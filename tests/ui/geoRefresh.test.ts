import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { BLOG_POST_OVERRIDES, BLOG_ADDENDA } from "@/lib/blogAddenda";
import { blogArticleJsonLd, blogFaqJsonLd, plainText } from "@/lib/blogJsonLd";
import { MULLYBOX_PAGE_JSON_LD, ORGANIZATION_JSON_LD, RESERVE_SERVICE_JSON_LD, WEBSITE_JSON_LD } from "@/lib/brandJsonLd";
import { giftFaq, giftFaqJsonLd } from "@/lib/gifts/giftSeasonFaq";
import { serializeJsonLd } from "@/lib/safeJsonLd";
import type { BlogPost } from "@/app/blog/posts";

const SLUG = "best-golf-subscription-boxes-2026-compared";
const o = BLOG_POST_OVERRIDES[SLUG];
const roundTrip = (d: unknown) => JSON.parse(serializeJsonLd(d));

describe("GEO refresh: comparison post", () => {
  it("intro plus short answer name all five services", () => {
    const lead = [o.intro ?? "", ...(o.answer?.paragraphs ?? [])].join(" ");
    for (const s of ["Mully Reserve", "ShortPar4", "Inside the Leather", "Random Golf Club", "Stitch Golf"]) expect(lead).toContain(s);
  });
  // s20 CRO review (c20eff0b) cut the intro to one line; the five names now
  // live in the excerpt and the comparison table.
  it("excerpt names all five services", () => {
    for (const s of ["Mully Reserve", "ShortPar4", "Inside the Leather", "Random Golf Club", "Stitch Golf"]) expect(o.excerpt).toContain(s);
  });
  it("table has five rows and every competitor row cites its live site", () => {
    expect(o.comparison?.rows).toHaveLength(5);
    for (const r of o.comparison!.rows.slice(1)) expect(r.service).toMatch(/\]\(https:\/\//);
    expect(o.comparison!.rows[0].service).toContain("](/subscription)");
  });
  it("FAQ has 4 to 6 items and FAQPage JSON-LD parses with plain-text answers", () => {
    const n = o.faq!.items.length;
    expect(n).toBeGreaterThanOrEqual(4);
    expect(n).toBeLessThanOrEqual(6);
    const ld = roundTrip(blogFaqJsonLd(o.faq!.items));
    expect(ld["@type"]).toBe("FAQPage");
    expect(ld.mainEntity).toHaveLength(n);
    for (const q of ld.mainEntity) expect(q.acceptedAnswer.text).not.toMatch(/\]\(/);
  });
  it("Article JSON-LD carries dateModified", () => {
    const post = { slug: SLUG, title: "t", excerpt: "e", image: "/x.jpg", publishedAt: "2026-04-19T17:52:53Z", updatedAt: "2026-04-19T17:52:53Z", ...o } as BlogPost & { dateModified?: string };
    const ld = roundTrip(blogArticleJsonLd(post));
    expect(ld["@type"]).toBe("Article");
    expect(ld.dateModified).toBe("2026-12-23");
  });
  it("Mully copy has no em dashes, no Mully prices, no retired claims", () => {
    const text = JSON.stringify([o, BLOG_ADDENDA[SLUG]]);
    expect(text).not.toMatch(/\u2014|--/);
    expect(text).not.toMatch(/\$\d/);
    expect(text).not.toMatch(/40\+|see your picks|cancel after|quarterly box|Mullybox/i);
  });
  it("plainText strips links", () => {
    expect(plainText("See [Gift a Season](/lp/gift-season).")).toBe("See Gift a Season.");
  });
});

describe("GEO refresh: gift FAQ", () => {
  it("schema mirrors the visible questions minus shipping timing", () => {
    const ld = roundTrip(giftFaqJsonLd());
    const visible = giftFaq("Order by X.").filter((f) => !f.timing);
    expect(ld.mainEntity.map((q: { name: string }) => q.name)).toEqual(visible.map((f) => f.q));
    expect(JSON.stringify(ld)).not.toMatch(/business day|Order by|\$\d/);
  });
  it("drops the unconfirmed member question and names only free size exchanges", () => {
    const all = JSON.stringify(giftFaq("Order by X."));
    expect(all).not.toMatch(/already a member/i);
    expect(all).toContain("size exchanges are free");
    expect(all).not.toMatch(/update (their )?sizes/i);
    expect(all).not.toMatch(/refund|store credit|30.day/i);
  });
});

describe("GEO refresh: brand schema", () => {
  it("parses, keeps alternateName Mullybox, and carries no price or ratings", () => {
    for (const d of [ORGANIZATION_JSON_LD, WEBSITE_JSON_LD, RESERVE_SERVICE_JSON_LD, MULLYBOX_PAGE_JSON_LD]) {
      const s = JSON.stringify(roundTrip(d));
      expect(s).not.toMatch(/offers|price|aggregateRating|review/i);
    }
    expect(ORGANIZATION_JSON_LD.alternateName).toContain("Mullybox");
    expect(MULLYBOX_PAGE_JSON_LD["@type"]).toBe("WebPage");
    expect(JSON.stringify(MULLYBOX_PAGE_JSON_LD)).not.toMatch(/"Product"/);
  });
  it("llms.txt has no em dashes or prices", () => {
    const t = readFileSync("public/llms.txt", "utf8");
    expect(t).not.toMatch(/\u2014|\$\d/);
    expect(t).toContain("https://www.mymully.com/subscription");
    expect(t).toContain("Pontiac, Michigan");
    expect(t).not.toMatch(/Detroit/);
  });
});
