/**
 * s39 GEO: the worth-it FAQ on the subscription comparison post, its Jan 1
 * title year rollover (URL and canonical unchanged), and llms.txt facts.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { BLOG_POST_OVERRIDES, postTitleFor } from "@/lib/blogAddenda";
import { blogArticleJsonLd, blogFaqJsonLd } from "@/lib/blogJsonLd";
import { serializeJsonLd } from "@/lib/safeJsonLd";
import { canonical } from "@/lib/seo";
import type { BlogPost } from "@/app/blog/posts";

const SLUG = "best-golf-subscription-boxes-2026-compared";
const TITLE = "The 5 Best Golf Subscription Boxes in 2026, Honestly Compared";
const o = BLOG_POST_OVERRIDES[SLUG];
const Q = "Is a golf clothing subscription worth it?";

describe("worth-it FAQ", () => {
  const item = o.faq!.items.find(f => f.q === Q)!;
  it("is in the FAQ, which stays at 4 to 7 items", () => {
    expect(item).toBeDefined();
    expect(o.faq!.items.length).toBeGreaterThanOrEqual(4);
    expect(o.faq!.items.length).toBeLessThanOrEqual(7);
    expect(o.faq!.items.map(f => f.q)).toEqual([
      "What is the best golf subscription box?",
      "What is the best golf gift subscription?",
      "How often does Mully Reserve ship?",
      "How much does Mully Reserve cost?",
      Q,
      "Is Mully Reserve worth it?",
      "Is a golf mystery box worth it?",
    ]);
  });
  it("says who it suits and who should skip, with checkable facts only", () => {
    expect(item.a).toMatch(/worth it if/i);
    expect(item.a).toMatch(/Skip it if/);
    expect(item.a).toContain("quarterly golf clothing subscription");
    expect(item.a).toContain("a Mully stylist picks for your fit");
    expect(item.a).toContain("your fit is confirmed before anything ships");
    expect(item.a).toContain("size exchanges are free");
    expect(item.a).not.toMatch(/\$\d|\u2014|\u2013|--|\bbox(es)?\b|update (his|their|your) sizes|business day|ships? (in|within)|cancel/i);
  });
  it("FAQPage JSON-LD parses and carries the question in plain text", () => {
    const ld = JSON.parse(serializeJsonLd(blogFaqJsonLd(o.faq!.items)));
    expect(ld["@type"]).toBe("FAQPage");
    const q = ld.mainEntity.find((e: { name: string }) => e.name === Q);
    expect(q.acceptedAnswer.text).toContain("Mully shop needs no subscription");
    expect(q.acceptedAnswer.text).not.toMatch(/\]\(/);
  });
});

describe("title year rollover", () => {
  it("keeps 2026 through Dec 31 ET and shows 2027 from Jan 1 00:00 ET", () => {
    expect(postTitleFor(SLUG, TITLE, new Date("2026-12-21T17:00:00Z"))).toBe(TITLE);
    expect(postTitleFor(SLUG, TITLE, new Date("2027-01-01T04:59:59Z"))).toBe(TITLE); // 23:59:59 ET Dec 31
    expect(postTitleFor(SLUG, TITLE, new Date("2027-01-01T05:00:00Z"))).toBe("The 5 Best Golf Subscription Boxes in 2027, Honestly Compared");
  });
  it("leaves other posts alone", () => {
    expect(postTitleFor("best-golf-polos-2026-quiet-golf-rhone", "Best Golf Polos 2026", new Date("2027-02-01T00:00:00Z"))).toBe("Best Golf Polos 2026");
  });
  it("Article headline follows the title; URL and canonical keep the 2026 slug", () => {
    const now = new Date("2027-01-02T12:00:00Z");
    const post = { slug: SLUG, title: postTitleFor(SLUG, TITLE, now), excerpt: "e", image: "/x.jpg", publishedAt: "2026-04-19T17:52:53Z", updatedAt: "2026-04-19T17:52:53Z", ...o } as BlogPost;
    const ld = JSON.parse(serializeJsonLd(blogArticleJsonLd(post)));
    expect(ld.headline).toContain("in 2027");
    expect(JSON.stringify(ld)).toContain(`/blog/${SLUG}`);
    expect(JSON.stringify(canonical(`/blog/${SLUG}`))).toContain(SLUG);
  });
});

describe("llms.txt", () => {
  const t = readFileSync("public/llms.txt", "utf8");
  it("uses the CRO fit standard, never size updates", () => {
    expect(t).toContain("A Mully stylist picks for their fit, and size exchanges are free.");
    expect(t).not.toMatch(/update (his |their )?sizes/i);
  });
  it("describes Reserve as a quarterly golf clothing subscription, never a box", () => {
    expect(t).toContain("- Mully Reserve is a quarterly golf clothing subscription.");
    // "subscription boxes" only in the comparison post's link (category term).
    const rest = t.split("\n").filter(l => !l.includes("/blog/best-golf-subscription-boxes-2026-compared")).join("\n");
    expect(rest).not.toMatch(/\bbox(es)?\b/i);
    expect(t).not.toMatch(/\u2014|\$\d/);
  });
  it("lists the spring guide in Key pages", () => {
    const keyPages = t.split("## Key pages")[1];
    expect(keyPages).toContain("(https://www.mymully.com/blog/what-to-wear-golfing-in-spring)");
  });
});
