import { beforeEach, describe, expect, it, vi } from "vitest";
const store = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  writes: [] as Array<{path:string;data:Record<string, unknown>}>,
  fail: false,
}));
vi.mock("@/lib/firebase-admin", () => {
  type Ref = {path:string;collection:(name:string)=>{doc:(id?:string)=>Ref}};
  const ref = (path:string): Ref => ({
    path, collection:(name:string)=>({doc:(id="event")=>ref(`${path}/${name}/${id}`)}),
  });
  return {adminDb:{
    collection:(name:string)=>({doc:(id:string)=>ref(`${name}/${id}`)}),
    runTransaction:async (fn:(tx:unknown)=>Promise<void>)=>{
      if(store.fail)throw new Error("storage unavailable");
      const writes: typeof store.writes = [];
      const put = (r:{path:string},data:Record<string,unknown>)=>writes.push({path:r.path,data});
      await fn({
        get:async(r:{path:string})=>({exists:store.docs.has(r.path),data:()=>store.docs.get(r.path)}),
        set:put,update:put,
      });
      for(const w of writes)store.docs.set(w.path,{...store.docs.get(w.path),...w.data});
      store.writes.push(...writes);
    },
  }};
});
vi.mock("firebase-admin/firestore",()=>({Timestamp:class Timestamp{},FieldValue:{serverTimestamp:()=>"server-time",arrayUnion:(...v:unknown[])=>({arrayUnion:v})}}));
import { POST } from "@/app/api/shop/signup/route";
import { EMAIL_CONSENT, SMS_CONSENT, normalizeSignupPhone } from "@/lib/shopSignup";
import { buildStageInputs } from "@/lib/klaviyo/syncState";
const req=(body:unknown,origin="https://mymully.com")=>new Request("https://mymully.com/api/shop/signup",{
  method:"POST",headers:{"Content-Type":"application/json",Origin:origin,"x-forwarded-for":"192.0.2.1"},body:JSON.stringify(body),
});
const email={stage:"email",email:" Test@Example.com ",interest:"tops",consent:true};
beforeEach(()=>{store.docs.clear();store.writes.length=0;store.fail=false});
describe("shop consent capture",()=>{
  it("rejects missing consent, invalid inputs and cross-origin requests without writes",async()=>{
    for(const body of [null,[],{...email,consent:false},{...email,email:"bad"},{...email,interest:"invented"},{stage:"sms",phone:"555",consent:true}]){
      expect((await POST(req(body))).status).toBe(400);
    }
    expect((await POST(req(email,"https://elsewhere.test"))).status).toBe(403);
    expect(store.writes).toHaveLength(0);
  });
  it("saves email before SMS, binds the follow-up receipt and records separate exact consent",async()=>{
    const r=await POST(req(email));expect(r.status).toBe(200);
    const {receipt,reward}=await r.json();
    expect(reward).toEqual({code:"MULLYEDIT10",percent:10});
    const lead=store.writes.find(w=>/^shop_marketing_leads\/[^/]+$/.test(w.path))!;
    expect(lead.data).toMatchObject({email:"test@example.com",interest:"tops",sendingStatus:"not_synced",emailConsent:{text:EMAIL_CONSENT,channel:"email",granted:true}});
    expect(lead.data).not.toHaveProperty("phone");
    expect((await POST(req({stage:"sms",phone:"(248) 555-0123",receipt,consent:false}))).status).toBe(400);
    const sms=await POST(req({stage:"sms",phone:"(248) 555-0123",receipt,consent:true}));
    expect(sms.status).toBe(200);
    expect((await sms.json()).reward).toEqual({code:"MULLYTEXT15",percent:15});
    expect(store.docs.get(lead.path)).toMatchObject({phone:"+12485550123",smsConsent:{text:SMS_CONSENT,channel:"sms"},email:"test@example.com"});
    expect((await POST(req({stage:"sms",phone:"+12485550124",receipt,consent:true}))).status).toBe(403);
  });
  it("will not attach SMS with an invented receipt or claim storage success on failure",async()=>{
    expect((await POST(req({stage:"sms",phone:"+12485550123",receipt:"a".repeat(64),consent:true}))).status).toBe(403);
    store.fail=true;
    const spy=vi.spyOn(console,"error").mockImplementation(()=>{});
    expect((await POST(req(email))).status).toBe(503);spy.mockRestore();
    expect(store.writes).toHaveLength(0);
  });
  it("honors honeypots and shared persistent rate limits",async()=>{
    await POST(req({...email,company:"bot"}));expect(store.writes).toHaveLength(0);
    for(let i=0;i<12;i++)expect((await POST(req(email))).status).toBe(200);
    expect((await POST(req(email))).status).toBe(429);
  });
  it("accepts the gift-reminders source with only its gifts interest, email stage only",async()=>{
    const gift={stage:"email",email:"gift@example.com",interest:"gifts",consent:true,source:"gift-reminders"};
    expect((await POST(req({...gift,interest:"tops"}))).status).toBe(400);
    expect((await POST(req({...email,interest:"gifts"}))).status).toBe(400);
    expect((await POST(req({stage:"sms",phone:"+12485550123",receipt:"a".repeat(64),consent:true,source:"gift-reminders"}))).status).toBe(400);
    expect(store.writes).toHaveLength(0);
    expect((await POST(req(gift))).status).toBe(200);
    const lead=store.writes.find(w=>/^shop_marketing_leads\/[^/]+$/.test(w.path))!;
    expect(lead.data).toMatchObject({email:"gift@example.com",interest:"gifts",source:"gift-reminders",emailConsent:{source:"gift-reminders",text:EMAIL_CONSENT}});
    expect((await POST(req({...email,source:"made-up"}))).status).toBe(200);
    expect(store.writes.filter(w=>/^shop_marketing_leads\/[^/]+$/.test(w.path)).at(-1)!.data).toMatchObject({source:"shop-edit-popup"});
  });
  it("gives gift-reminders signups no reward code, in the response, the lead or Klaviyo",async()=>{
    const r=await POST(req({stage:"email",email:"gift@example.com",interest:"gifts",consent:true,source:"gift-reminders"}));
    const body=await r.json();
    expect(body.ok).toBe(true);expect(body).not.toHaveProperty("reward");
    const path=store.writes.find(w=>/^shop_marketing_leads\/[^/]+$/.test(w.path))!.path;
    const doc=store.docs.get(path)!;
    expect(doc).not.toHaveProperty("reward");
    const {email:stage}=buildStageInputs("shop_marketing_leads",path.split("/")[1],{...doc,interests:["gifts"]});
    expect(stage!.source).toBe("gift-reminders");
    expect(stage!.properties).not.toHaveProperty("mully_reward_code");
    expect(stage!.properties).not.toHaveProperty("mully_reward_percent");
    expect(stage!.eventProperties).toMatchObject({interest:"gifts"});
    expect(stage!.eventProperties).not.toHaveProperty("reward_code");
    // The popup still carries its code.
    const popup=buildStageInputs("shop_marketing_leads","p",{email:"p@example.com",interest:"tops",source:"shop-edit-popup",emailConsent:{granted:true,source:"shop-edit-popup"}});
    expect(popup.email!.properties).toMatchObject({mully_reward_code:"MULLYEDIT10"});
    expect(popup.email!.eventProperties).toMatchObject({reward_code:"MULLYEDIT10",interest:"tops"});
  });
  it("a repeat gift-reminders signup keeps the lead's source and interest and appends gifts",async()=>{
    expect((await POST(req(email))).status).toBe(200);
    const path=store.writes.find(w=>/^shop_marketing_leads\/[^/]+$/.test(w.path))!.path;
    expect((await POST(req({...email,interest:"gifts",source:"gift-reminders"}))).status).toBe(200);
    const last=store.writes.filter(w=>w.path===path).at(-1)!.data;
    expect(last).not.toHaveProperty("source");
    expect(last).not.toHaveProperty("interest");
    expect(last).not.toHaveProperty("reward");
    expect(last.interests).toEqual({arrayUnion:["gifts"]});
    expect(store.docs.get(path)).toMatchObject({source:"shop-edit-popup",interest:"tops",reward:{code:"MULLYEDIT10"},emailConsent:{source:"gift-reminders"}});
  });
  it("normalizes US and international numbers without guessing malformed input",()=>{
    expect(normalizeSignupPhone("248-555-0123")).toBe("+12485550123");
    expect(normalizeSignupPhone("+44 7700 900123")).toBe("+447700900123");
    expect(normalizeSignupPhone("call me")).toBeNull();
  });
});
describe("spring-preseason source",()=>{
  it("accepts only its spring interest, gets no reward, and lands Klaviyo on /",async()=>{
    const base={stage:"email",email:"spring@example.com",consent:true,source:"spring-preseason"};
    expect((await POST(req({...base,interest:"gifts"}))).status).toBe(400);
    const r=await POST(req({...base,interest:"spring"}));
    const body=await r.json();
    expect(body.ok).toBe(true);expect(body).not.toHaveProperty("reward");
    const path=store.writes.find(w=>/^shop_marketing_leads\/[^/]+$/.test(w.path))!.path;
    const doc=store.docs.get(path)!;
    expect(doc).toMatchObject({source:"spring-preseason",interest:"spring",emailConsent:{source:"spring-preseason",text:EMAIL_CONSENT}});
    const {email:stage}=buildStageInputs("shop_marketing_leads",path.split("/")[1],doc);
    expect(stage!.source).toBe("spring-preseason");
    expect(stage!.properties).toMatchObject({mully_signup_landing_path:"/",mully_interest:"spring"});
    expect(stage!.properties).not.toHaveProperty("mully_reward_code");
    const gift=buildStageInputs("shop_marketing_leads","g",{email:"g@example.com",source:"gift-reminders",interest:"gifts",emailConsent:{granted:true,source:"gift-reminders"}});
    expect(gift.email!.properties).toMatchObject({mully_signup_landing_path:"/shop/gifts"});
  });
});
