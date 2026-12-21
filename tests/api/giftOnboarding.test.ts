import { describe, it, expect, vi, beforeEach } from "vitest";

const sendPlainText = vi.fn();
const patchGiftOrder = vi.fn();
const captureGiftSeasonEvent = vi.fn();

vi.mock("@/lib/email/resend", () => ({ sendPlainText: (...a: unknown[]) => sendPlainText(...a) }));
vi.mock("@/lib/gifts/giftOrder", () => ({
  getSeasonGiftsInFlight: vi.fn(async () => {
    throw new Error("default loader must not run in tests");
  }),
  patchGiftOrder: (...a: unknown[]) => patchGiftOrder(...a),
}));
vi.mock("@/lib/gifts/giftSeasonServer", () => ({
  captureGiftSeasonEvent: (...a: unknown[]) => captureGiftSeasonEvent(...a),
  giftEventProps: (id: string) => ({ gift_order_id: id }),
  getOrderDeliveredAt: vi.fn(async () => {
    throw new Error("default delivery lookup must not run in tests");
  }),
}));

import { sendDueOnboardingEmails } from "@/lib/gifts/giftOnboardingSend";
import {
  fitCheckEmailDue,
  needsDeliveryLookup,
  seasonOneDelivery,
  welcomeEmailDue,
} from "@/lib/gifts/giftOnboarding";
import {
  ONBOARDING_FROM_NAME,
  buildFitCheckEmail,
  buildRecipientWelcomeEmail,
} from "@/lib/email/templates/giftSeasonEmails";
import type { GiftOrderDoc } from "@/lib/gifts/giftOrder";

const DAY = 86_400_000;
const ON = { GIFT_SEASON_ONBOARDING_EMAILS_ENABLED: "true" };
const ORIGIN = "https://mymully.com";

// 2026-12-10 noon New York.
const shippedAt = Date.parse("2026-12-10T12:00:00-05:00");
const deliveredAt = Date.parse("2026-12-14T15:00:00-05:00");
const fullSizing = { shirt: "L", waist: "34", inseam: '32"', shoe: "10", glove_size: "L", glove_hand: "Left" };

const base = {
  gift_kind: "season",
  status: "season_active",
  recipient_email: "sam@example.com",
  recipient_first_name: "Sam",
  purchaser_first_name: "Alex",
  purchaser_email: "alex@example.com",
  gift_message: "Happy holidays",
  seasons_total: 4,
  ship_mode: "to_recipient",
  sizing_token: "tok123",
  sizing: { shirt: "L" },
  recipient_notice_on: null,
  recipient_notice_sent_at: null,
  first_box_shipped_at: shippedAt,
  box_orders: [{ box_number: 1, shopify_order_id: "1001", shipped_at: shippedAt }],
} as unknown as GiftOrderDoc;

const at = (iso: string) => Date.parse(iso);
const run = (docs: GiftOrderDoc[], nowMs: number, opts: { env?: Record<string, string>; delivered?: number | null } = {}) =>
  sendDueOnboardingEmails(nowMs, ORIGIN, {
    env: opts.env ?? ON,
    load: async () => docs.map((data, i) => ({ id: String(9 + i), data })),
    deliveredAt: async () => (opts.delivered === undefined ? deliveredAt : opts.delivered),
  });

const FORBIDDEN = [/\u2014/, /\u2013/, / -- /, /!/, /\$/, /\bbox(es)?\b/i, /\bcode\b/i, /business days/i, /Founder/];
/** Visible copy only: tags (and <!DOCTYPE>) stripped, alt/title attributes kept. */
function visible(html: string): string {
  const attrs = [...html.matchAll(/\s(?:alt|title)="([^"]*)"/g)].map((m) => m[1]).join(" ");
  return html.replace(/<[^>]*>/g, " ") + " " + attrs;
}
function expectCopyRules(s: string) {
  for (const re of FORBIDDEN) expect(s, `${re}`).not.toMatch(re);
}

describe("onboarding schedule (pure)", () => {
  it("season 1 delivered: Shopify date first, ship-date estimate after 7 days, else nothing", () => {
    expect(seasonOneDelivery({ ...base, first_box_delivered_at: deliveredAt }, deliveredAt + 1)).toEqual({ basis: "delivered", atMs: deliveredAt });
    expect(seasonOneDelivery(base, shippedAt + 6 * DAY)).toBeNull();
    expect(seasonOneDelivery(base, shippedAt + 7 * DAY)).toEqual({ basis: "estimated", atMs: shippedAt + 7 * DAY });
    expect(seasonOneDelivery({ ...base, box_orders: [{ box_number: 1, shipped_at: null }], first_box_shipped_at: null } as unknown as GiftOrderDoc, at("2027-01-30T12:00:00Z"))).toBeNull();
  });

  it("E1: on delivery (no gift date on season gifts), 7am New York", () => {
    const d = { ...base, first_box_delivered_at: deliveredAt };
    expect(welcomeEmailDue(d, at("2026-12-14T06:30:00-05:00")).due).toBe(false);
    expect(welcomeEmailDue(d, at("2026-12-14T16:00:00-05:00")).due).toBe(true);
    expect(welcomeEmailDue(d, at("2026-12-15T06:00:00-05:00"))).toMatchObject({ due: false, reason: "before_send_hour" });
    // Not delivered yet (shipped yesterday, no Shopify date): wait.
    expect(welcomeEmailDue(base, shippedAt + DAY)).toMatchObject({ due: false, reason: "not_delivered" });
    // gift_deliver_on is the legacy /lp/gift reveal date: never read here.
    const legacy = { ...d, gift_deliver_on: "2027-01-31" } as unknown as GiftOrderDoc;
    expect(welcomeEmailDue(legacy, at("2026-12-14T16:00:00-05:00")).due).toBe(true);
  });

  it("E1: needs a recipient email, skips the gift note, and goes stale", () => {
    const d = { ...base, first_box_delivered_at: deliveredAt };
    const now = at("2026-12-15T12:00:00-05:00");
    expect(welcomeEmailDue({ ...d, recipient_email: "" }, now).due).toBe(false);
    expect(welcomeEmailDue({ ...d, recipient_notice_on: "2026-12-20" }, now)).toMatchObject({ reason: "gift_note" });
    expect(welcomeEmailDue({ ...d, recipient_notice_sent_at: 123 }, now)).toMatchObject({ reason: "gift_note" });
    expect(welcomeEmailDue({ ...d, recipient_welcome_sent_at: 1 }, now)).toMatchObject({ reason: "sent" });
    expect(welcomeEmailDue(d, at("2027-01-10T12:00:00-05:00"))).toMatchObject({ reason: "stale" });
  });

  it("E2: 3 days after delivery, after the gift date, after E1", () => {
    const d = { ...base, first_box_delivered_at: deliveredAt, recipient_welcome_sent_at: deliveredAt + DAY / 24 };
    expect(fitCheckEmailDue(d, at("2026-12-16T12:00:00-05:00"))).toMatchObject({ due: false, reason: "not_yet" });
    expect(fitCheckEmailDue(d, at("2026-12-17T07:30:00-05:00")).due).toBe(true);
    // E1 still due and unsent: E2 waits.
    const noE1 = { ...d, recipient_welcome_sent_at: null };
    expect(fitCheckEmailDue(noE1, at("2026-12-17T07:30:00-05:00"))).toMatchObject({ reason: "welcome_pending" });
    // Gift note set (E1 skipped): E2 still goes, counted from the note date.
    const noted = { ...noE1, recipient_notice_on: "2026-12-20" };
    expect(fitCheckEmailDue(noted, at("2026-12-22T12:00:00-05:00")).due).toBe(false);
    expect(fitCheckEmailDue(noted, at("2026-12-23T12:00:00-05:00")).due).toBe(true);
    expect(fitCheckEmailDue({ ...d, recipient_fit_check_sent_at: 1 }, at("2026-12-17T12:00:00-05:00"))).toMatchObject({ reason: "sent" });
  });

  it("asks Shopify only while an email is still open", () => {
    const now = at("2026-12-12T12:00:00-05:00");
    expect(needsDeliveryLookup(base, now)).toBe(true);
    expect(needsDeliveryLookup({ ...base, first_box_delivered_at: deliveredAt }, now)).toBe(false);
    expect(needsDeliveryLookup({ ...base, recipient_welcome_sent_at: 1, recipient_fit_check_sent_at: 1 }, now)).toBe(false);
    expect(needsDeliveryLookup({ ...base, recipient_email: "" }, now)).toBe(false);
  });
});

describe("E1 / E2 copy", () => {
  const welcome = (o: Partial<Parameters<typeof buildRecipientWelcomeEmail>[0]> = {}) =>
    buildRecipientWelcomeEmail({
      recipientFirstName: "Sam",
      purchaserFirstName: "Alex",
      giftMessage: "Happy holidays",
      seasonsTotal: 4,
      seasonNumber: 1,
      seasonStatusLine: "delivered",
      sizesOnFile: false,
      sizesUrl: "https://mymully.com/gift-address/tok123",
      ...o,
    });

  it("multi-season: Confirm my sizes, season N of M, three bullets", () => {
    const e = welcome();
    expect(e.subject).toBe("Alex gave you 4 seasons of Mully");
    expect(e.text).toContain("Alex gave you 4 seasons of Mully Reserve.");
    expect(e.text).toContain("Here's how it works. Each season, a Mully stylist picks golf clothes for you based on your sizes and what you like to wear. Then it ships to you.");
    expect(e.text).toContain("- Before each new season, we'll email you a heads-up so you can update your sizes.");
    expect(e.preview).toBe("Here's what's coming and the one thing we need from you.");
    expect(e.text).toContain('Their note: "Happy holidays"');
    expect(e.text).toContain("The one thing we need is your sizes for the next season. It takes about a minute.");
    expect(e.text).toContain("Confirm my sizes: https://mymully.com/gift-address/tok123");
    expect(e.text).toContain("- Season 1 of 4: delivered");
    expect(e.text.match(/Size exchanges are free/g)).toHaveLength(1);
    expect(e.text).toContain("Enjoy the gift,\nDrew\nCEO, Mully");
    expect(e.html).toContain('href="https://mymully.com/gift-address/tok123"');
    expect(e.html).toContain(">Confirm my sizes</a>");
    expectCopyRules(e.subject + e.preview + e.text + visible(e.html));
  });

  it("multi-season with sizes on file: Check my sizes and the alternate line", () => {
    const e = welcome({ sizesOnFile: true, seasonStatusLine: "on its way" });
    expect(e.text).toContain("We have your sizes on file. Take a look in case anything changed.");
    expect(e.text).toContain("Check my sizes: https://mymully.com/gift-address/tok123");
    expect(e.text).not.toContain("Confirm my sizes");
    expect(e.text).not.toContain("The one thing we need");
    expect(e.text).toContain("- Season 1 of 4: on its way");
  });

  it("1 season: no sizes button, exchange line instead, duplicate bullet dropped", () => {
    const e = welcome({ seasonsTotal: 1, sizesUrl: null });
    expect(e.subject).toBe("Alex gave you a season of Mully");
    expect(e.text).toContain("Alex gave you a season of Mully Reserve.");
    expect(e.text).toContain("Here's how it works. A Mully stylist picks golf clothes for you based on your sizes and what you like to wear, then ships them to you.");
    expect(e.text + e.html).not.toMatch(/Each season/i);
    expect(e.preview).toBe("Here's what's coming and how it works.");
    expect(e.text).not.toMatch(/gift-address|Confirm my sizes|Check my sizes|The one thing we need/);
    expect(e.html).not.toMatch(/gift-address|<a /);
    expect(e.text).toContain("What to expect:\n- Your season: delivered\n\nEnjoy the gift,");
    expect(e.text).not.toContain("Before each new season");
    expect(e.html).not.toContain("Before each new season");
    expect(e.text.match(/Size exchanges are free/g)).toHaveLength(1);
    expect(e.text).not.toContain("- Size exchanges are free");
    expectCopyRules(e.text + visible(e.html));
  });

  it("2-season subject and first line say 2 seasons", () => {
    const e = welcome({ seasonsTotal: 2 });
    expect(e.subject).toBe("Alex gave you 2 seasons of Mully");
    expect(e.text).toContain("Alex gave you 2 seasons of Mully Reserve.");
    expect(e.text).toContain("- Season 1 of 2: delivered");
  });

  it("never says plain \"a stylist\"", () => {
    for (const n of [1, 2, 4]) {
      const e = welcome({ seasonsTotal: n, sizesUrl: n > 1 ? "https://x" : null });
      expect(e.text + e.html).not.toMatch(/\ba stylist\b/i);
      expect(e.text).toMatch(/a Mully stylist/i);
    }
  });

  it("buyer_first_name empty falls back to Someone everywhere", () => {
    for (const name of [null, "", "  "]) {
      const e = welcome({ purchaserFirstName: name });
      expect(e.subject).toBe("Someone gave you 4 seasons of Mully");
      expect(e.text).toContain("Someone gave you 4 seasons of Mully Reserve.");
      const one = welcome({ purchaserFirstName: name, seasonsTotal: 1, sizesUrl: null });
      expect(one.subject).toBe("Someone gave you a season of Mully");
      const f = buildFitCheckEmail({ recipientFirstName: "Sam", purchaserFirstName: name, seasonsTotal: 1, sizesUrl: null });
      expect(f.text).toContain("Your season from Someone should be with you now.");
    }
  });

  it("no note line without a gift message; merge fields are escaped in HTML", () => {
    expect(welcome({ giftMessage: null }).text).not.toContain("Their note");
    expect(welcome({ giftMessage: "<b>hi</b>" }).html).toContain("&lt;b&gt;hi&lt;/b&gt;");
  });

  it("E2: reply-only, first season vs season, Update my sizes for multi only", () => {
    const multi = buildFitCheckEmail({ recipientFirstName: "Sam", purchaserFirstName: "Alex", seasonsTotal: 2, sizesUrl: "https://mymully.com/gift-address/tok123" });
    expect(multi.subject).toBe("How did it fit?");
    expect(multi.preview).toBe("Just reply. It goes straight to your stylist.");
    expect(multi.text).toContain("Your first season from Alex should be with you now. How did it fit?");
    expect(multi.text).toContain("Update my sizes: https://mymully.com/gift-address/tok123");
    expect(multi.text).not.toMatch(/[?&]fit=/);
    expect(multi.text.trimEnd()).toMatch(/Drew\nCEO, Mully$/);
    expectCopyRules(multi.subject + multi.preview + multi.text + visible(multi.html));
    const one = buildFitCheckEmail({ recipientFirstName: "Sam", purchaserFirstName: "Alex", seasonsTotal: 1, sizesUrl: null });
    expect(one.text).toContain("Your season from Alex should be with you now.");
    expect(one.text).not.toMatch(/gift-address|Update my sizes/);
    expect(one.html).not.toMatch(/<a /);
  });
});

describe("sendDueOnboardingEmails", () => {
  beforeEach(() => {
    sendPlainText.mockReset();
    patchGiftOrder.mockReset().mockResolvedValue(undefined);
    captureGiftSeasonEvent.mockReset().mockResolvedValue(undefined);
  });

  it("flag off: nothing loads, nothing is looked up, nothing sends", async () => {
    const load = vi.fn(async () => [{ id: "9", data: base }]);
    const deliveredAtFn = vi.fn(async () => deliveredAt);
    for (const env of [{}, { GIFT_SEASON_ONBOARDING_EMAILS_ENABLED: "false" }, { GIFT_SEASON_ONBOARDING_EMAILS_ENABLED: "1" }]) {
      const r = await sendDueOnboardingEmails(at("2026-12-20T12:00:00-05:00"), ORIGIN, { env, load, deliveredAt: deliveredAtFn });
      expect(r.enabled).toBe(false);
    }
    expect(load).not.toHaveBeenCalled();
    expect(deliveredAtFn).not.toHaveBeenCalled();
    expect(sendPlainText).not.toHaveBeenCalled();
    expect(patchGiftOrder).not.toHaveBeenCalled();
  });

  it("sends E1 from Drew with the gift-address link, stamps delivered + sent_at", async () => {
    sendPlainText.mockResolvedValue("re_1");
    const r = await run([base], at("2026-12-15T12:00:00-05:00"));
    expect(r.welcome).toEqual({ sent: 1, failed: 0 });
    expect(r.fit_check).toEqual({ sent: 0, failed: 0 });
    expect(patchGiftOrder).toHaveBeenCalledWith("9", { first_box_delivered_at: deliveredAt });
    const email = sendPlainText.mock.calls[0][0];
    expect(email.to).toBe("sam@example.com");
    expect(email.fromName).toBe("Drew, CEO @ Mully");
    expect(ONBOARDING_FROM_NAME).toBe("Drew, CEO @ Mully");
    // No address override: the default verified sender, info@mymully.com.
    expect(email).not.toHaveProperty("fromAddress");
    expect(email.idempotencyKey).toBe("gift-season-recipient-welcome:9");
    expect(email.dedupeKey).toBe("gift-season-recipient-welcome:9:a1");
    expect(email.subject).toBe("Alex gave you 4 seasons of Mully");
    expect(email.replyTo).toBeUndefined();
    expect(email.text).toContain("Confirm my sizes: https://mymully.com/gift-address/tok123?utm_source=gift_season");
    expect(email.text).toContain("- Season 1 of 4: delivered");
    expect(email.html).toContain(">Confirm my sizes</a>");
    expect(patchGiftOrder).toHaveBeenCalledWith("9", expect.objectContaining({ recipient_welcome_sent_at: expect.any(Number) }));
  });

  it("estimated delivery (no Shopify date): E1 says on its way", async () => {
    sendPlainText.mockResolvedValue("re_1");
    await run([base], shippedAt + 8 * DAY, { delivered: null });
    expect(sendPlainText.mock.calls[0][0].text).toContain("- Season 1 of 4: on its way");
    expect(patchGiftOrder).not.toHaveBeenCalledWith("9", expect.objectContaining({ first_box_delivered_at: expect.anything() }));
  });

  it("multi-season with sizes on file: Check my sizes", async () => {
    sendPlainText.mockResolvedValue("re_1");
    await run([{ ...base, sizing: fullSizing } as GiftOrderDoc], at("2026-12-15T12:00:00-05:00"));
    const email = sendPlainText.mock.calls[0][0];
    expect(email.text).toContain("We have your sizes on file. Take a look in case anything changed.");
    expect(email.text).toContain("Check my sizes: https://mymully.com/gift-address/tok123");
  });

  it("seasons_total = 1 and buyer name empty: no sizes link, Someone", async () => {
    sendPlainText.mockResolvedValue("re_1");
    const one = { ...base, seasons_total: 1, status: "completed", purchaser_first_name: null } as unknown as GiftOrderDoc;
    await run([one], at("2026-12-15T12:00:00-05:00"));
    const email = sendPlainText.mock.calls[0][0];
    expect(email.subject).toBe("Someone gave you a season of Mully");
    expect(email.text).not.toMatch(/gift-address/);
    expect(email.text).toContain("- Your season: delivered");
  });

  it("recipient_notice_on / recipient_notice_sent_at set: E1 never sends", async () => {
    sendPlainText.mockResolvedValue("re_1");
    const now = at("2026-12-15T12:00:00-05:00");
    const r = await run(
      [
        { ...base, recipient_notice_on: "2026-12-12" } as GiftOrderDoc,
        { ...base, recipient_notice_sent_at: Date.now() } as GiftOrderDoc,
      ],
      now
    );
    expect(r.welcome.sent).toBe(0);
    expect(sendPlainText).not.toHaveBeenCalled();
  });

  it("no recipient email: nothing sends", async () => {
    const r = await run([{ ...base, recipient_email: "" } as GiftOrderDoc], at("2026-12-15T12:00:00-05:00"));
    expect(r.results).toEqual([]);
    expect(sendPlainText).not.toHaveBeenCalled();
  });

  it("idempotent: a stamped gift is not sent again; a failure does not stamp", async () => {
    sendPlainText.mockResolvedValue("re_1");
    const now = at("2026-12-15T12:00:00-05:00");
    // Simulate the cron running twice against the persisted doc.
    let doc: GiftOrderDoc = base;
    patchGiftOrder.mockImplementation(async (_id: string, patch: Partial<GiftOrderDoc>) => {
      doc = { ...doc, ...patch };
    });
    await run([doc], now);
    await run([doc], now + 60 * 60 * 1000);
    await run([doc], now + 2 * 60 * 60 * 1000);
    expect(sendPlainText).toHaveBeenCalledTimes(1);

    sendPlainText.mockReset().mockRejectedValueOnce(new Error("resend down")).mockResolvedValueOnce(null);
    patchGiftOrder.mockReset().mockResolvedValue(undefined);
    const r = await run([base, { ...base, recipient_welcome_attempts: 1 } as GiftOrderDoc], now);
    expect(r.welcome).toEqual({ sent: 0, failed: 2 });
    for (const [, patch] of patchGiftOrder.mock.calls) {
      expect(patch).not.toHaveProperty("recipient_welcome_sent_at");
      expect(patch).not.toHaveProperty("status");
    }
    expect(patchGiftOrder).toHaveBeenCalledWith("9", expect.objectContaining({ recipient_welcome_attempts: 1 }));
    expect(patchGiftOrder).toHaveBeenCalledWith("10", expect.objectContaining({ recipient_welcome_attempts: 2 }));
    expect(sendPlainText.mock.calls[1][0].dedupeKey).toBe("gift-season-recipient-welcome:10:a2");
    // Stops after the last attempt.
    sendPlainText.mockReset();
    await run([{ ...base, recipient_welcome_attempts: 3 } as GiftOrderDoc], now);
    expect(sendPlainText).not.toHaveBeenCalled();
  });

  it("E2 sends once, 3 days after delivery, never in the same run as E1", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    sendPlainText.mockResolvedValue("re_2");
    let doc: GiftOrderDoc = base;
    patchGiftOrder.mockImplementation(async (_id: string, patch: Partial<GiftOrderDoc>) => {
      doc = { ...doc, ...patch };
    });
    // Flag switched on late: E1 and E2 are both past due. E1 goes first.
    const day18 = at("2026-12-18T12:00:00-05:00");
    vi.setSystemTime(day18);
    let r = await run([doc], day18);
    expect(r.welcome.sent).toBe(1);
    expect(r.fit_check.sent).toBe(0);
    r = await run([doc], day18 + DAY);
    expect(r.fit_check.sent).toBe(0);
    r = await run([doc], day18 + 3 * DAY);
    expect(r.fit_check.sent).toBe(1);
    const email = sendPlainText.mock.calls[1][0];
    expect(email.subject).toBe("How did it fit?");
    expect(email.fromName).toBe("Drew, CEO @ Mully");
    expect(email).not.toHaveProperty("fromAddress");
    expect(email.replyTo).toBeUndefined();
    expect(email.idempotencyKey).toBe("gift-season-fit-check:9");
    expect(email.text).toContain("Update my sizes: https://mymully.com/gift-address/tok123");
    r = await run([doc], day18 + 4 * DAY);
    expect(r.fit_check.sent).toBe(0);
    expect(sendPlainText).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("From header is \"Drew, CEO @ Mully\" <info@mymully.com>, Reply-To info@mymully.com", async () => {
    const real = await vi.importActual<typeof import("@/lib/email/resend")>("@/lib/email/resend");
    expect(real.fromHeader(ONBOARDING_FROM_NAME)).toBe('"Drew, CEO @ Mully" <info@mymully.com>');
    expect(real.REPLY_TO).toBe("info@mymully.com");
  });

  it("a Shopify lookup error falls back to the estimate and never throws", async () => {
    sendPlainText.mockResolvedValue("re_1");
    const r = await sendDueOnboardingEmails(shippedAt + 8 * DAY, ORIGIN, {
      env: ON,
      load: async () => [{ id: "9", data: base }],
      deliveredAt: async () => {
        throw new Error("shopify 500");
      },
    });
    expect(r.welcome.sent).toBe(1);
    expect(sendPlainText.mock.calls[0][0].text).toContain("on its way");
  });
});

describe("gift date from the order", () => {
  it("season gifts never store gift_deliver_on (legacy /lp/gift only)", async () => {
    const { readGiftSeasonOrderData } = await import("@/lib/gifts/giftSeasonOrderData");
    const g = readGiftSeasonOrderData({
      note_attributes: [
        { name: "gift_deliver_on", value: "2026-12-25" },
        { name: "gift_notify_recipient", value: "true" },
        { name: "gift_notify_on", value: "2026-12-24" },
        { name: "gift_recipient_email", value: "sam@example.com" },
      ],
      line_items: [],
      created_at: "2026-12-20T15:00:00Z",
    });
    expect(g).not.toHaveProperty("giftDeliverOn");
    expect(g.recipientNoticeOn).toBe("2026-12-24");
    const { readFileSync } = await import("fs");
    const src = readFileSync("src/app/api/webhooks/shopify/orders-paid/route.ts", "utf8");
    const season = src.slice(src.indexOf("async function persistGiftSeasonOrder"));
    expect(season.slice(0, season.indexOf("await createGiftOrderDoc(doc)"))).not.toMatch(/gift_deliver_on/);
  });
});
