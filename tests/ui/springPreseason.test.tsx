/**
 * s40: /blog/what-to-wear-golfing-in-spring pre-season refresh. Short answer
 * by temperature band with spring months, month FAQ items in one FAQPage with
 * the stored FAQ, dateModified 2026-12-23, and Mully Reserve as the next step.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const ph = vi.hoisted(() => ({ capture: vi.fn(), get_distinct_id: vi.fn(() => "d") }));
vi.mock("posthog-js", () => ({ default: ph }));
vi.mock("@/lib/firebase", () => ({ app: {}, auth: null, db: null }));

import { applyAddenda, BLOG_ADDENDA, BLOG_POST_OVERRIDES } from "@/lib/blogAddenda";
import { BLOG_COMMERCE, endCopyFor, endIntentFor, primaryMoneyPage } from "@/lib/blogCommerce";
import { blogArticleJsonLd } from "@/lib/blogJsonLd";
import { faqPageJsonLd } from "@/lib/blogFaq";
import { serializeJsonLd } from "@/lib/safeJsonLd";
import { WEAR_GUIDE_HUB_PATHS, WEAR_GUIDE_PATHS } from "@/lib/wearGuides";
import { ShortAnswerBox } from "@/app/blog/commerce/BlogCommerce";
import type { BlogPost } from "@/app/blog/posts";

const SLUG = "what-to-wear-golfing-in-spring";
const o = BLOG_POST_OVERRIDES[SLUG];
const BANNED = /[\u2014\u2013]|--|mullybox|\bbox(es)?\b|\$\d|update (his|their|your) sizes|waterproof|typically|cancel|ships? (in|by)/i;
// The stored section FAQ (Supabase), as live on 2026-12-21.
const STORED = [
  "What should I wear golfing in 50 degree weather?",
  "Should I wear shorts or pants for spring golf?",
  "Is a vest or a quarter-zip better for spring golf?",
  "What is Mully Reserve?",
];

describe("spring guide pre-season refresh", () => {
  it("short answer covers every temperature band with spring months", () => {
    const text = o.answer!.paragraphs.join(" ");
    for (const band of ["40s", "50s", "60s", "70s"]) expect(text).toContain(`In the ${band}`);
    for (const month of ["March", "April", "May"]) expect(text).toContain(month);
    expect(text).not.toMatch(BANNED);
    expect(text).not.toMatch(/\]\(/); // plain sentences, quotable whole
  });

  it("FAQ carries no unsourced temperature-swing number", () => {
    expect(JSON.stringify(o.faq)).not.toMatch(/20 degrees|swing about/);
  });

  it("is a plain block (the Reserve answer box and sticky bar stay off)", () => {
    expect(BLOG_COMMERCE[SLUG].reserveAnswer).toBeFalsy();
    const html = renderToStaticMarkup(<ShortAnswerBox heading={o.answer!.heading} paragraphs={o.answer!.paragraphs} />);
    expect(html).toContain("The short answer");
    expect(html).toContain("In the 40s (most March mornings)");
    expect(html).not.toContain("<a");
  });

  it("adds 4 new FAQ items that do not repeat the stored ones, in one FAQPage that parses", () => {
    const items = o.faq!.items;
    expect(items.length).toBeGreaterThanOrEqual(3);
    expect(items.length).toBeLessThanOrEqual(4);
    for (const f of items) {
      expect(STORED).not.toContain(f.q);
      expect(`${f.q} ${f.a}`).not.toMatch(BANNED);
    }
    const all = [...STORED.map(q => ({ question: q, answer: "a" })), ...items.map(f => ({ question: f.q, answer: f.a }))];
    const ld = JSON.parse(serializeJsonLd(faqPageJsonLd(all)));
    expect(ld["@type"]).toBe("FAQPage");
    expect(ld.mainEntity).toHaveLength(8);
    for (const q of ld.mainEntity) expect(q.acceptedAnswer.text).not.toMatch(/\]\(/);
  });

  it("FAQ links resolve to live wear guides", () => {
    const known = new Set([...WEAR_GUIDE_PATHS, ...WEAR_GUIDE_HUB_PATHS]);
    const links = o.faq!.items.flatMap(f => [...f.a.matchAll(/\]\((\/[^)]+)\)/g)].map(m => m[1]));
    expect(links.length).toBeGreaterThan(0);
    for (const l of links) expect(known.has(l), l).toBe(true);
  });

  it("dateModified is the ship date in Article JSON-LD", () => {
    expect(o.dateModified).toBe("2026-12-23");
    const post = { slug: SLUG, title: "t", excerpt: "e", image: "/x.jpg", publishedAt: "2026-12-04T22:21:00Z", updatedAt: "2026-12-04T22:21:00Z", ...o } as BlogPost;
    expect(JSON.parse(serializeJsonLd(blogArticleJsonLd(post))).dateModified).toBe("2026-12-23");
  });

  it("next step is Mully Reserve at /subscription once no seasonal lead runs", () => {
    const own = endIntentFor(SLUG, "Guides", BLOG_COMMERCE[SLUG]);
    expect(own).toBe("reserve");
    const copy = endCopyFor(primaryMoneyPage(own, { giftLead: false }));
    expect(copy.href).toBe("/subscription");
  });

  it("keeps the s34 seeding addenda", () => {
    const text = JSON.stringify(BLOG_ADDENDA[SLUG]);
    for (const p of ["/guides/what-to-wear/golf-in-45-degrees", "/guides/what-to-wear/golf-in-the-rain", "/guides/dress-code"]) expect(text).toContain(p);
  });

  it("rewrites the stored Reserve brand line to brands on /subscription or in the shop", () => {
    const heading = "Let a stylist build the spring layers";
    const stored = [{ heading, paragraphs: [
      "If you'd rather not assemble the system piece by piece, [Mully Reserve](/subscription) is one curated shipment each season. You take a short style quiz on fit, sizing and the brands you already wear, and a Mully stylist picks 4 to 6 pieces from 20+ brands, including Greyson, Rhone, Quiet Golf, Field Day and Penfold.",
      "Your sizing is confirmed before anything ships, and size exchanges are free.",
    ] }];
    const [out] = applyAddenda(SLUG, stored).filter(sec => sec.heading === heading);
    expect(out.paragraphs[0]).toBe("If you'd rather not assemble the system piece by piece, [Mully Reserve](/subscription) is one curated shipment each season. You take a short style quiz on fit, sizing and the brands you already wear, and a Mully stylist picks 4 to 6 pieces from brands like Rhone, Olydoe, Duck Head, Quiet Golf, Field Day Sporting Co. and Penfold.");
    expect(out.paragraphs[0]).not.toMatch(/20\+|Greyson/);
    expect(out.paragraphs[1]).toBe(stored[0].paragraphs[1]);
    expect(stored[0].paragraphs[0]).toContain("20+ brands"); // input not mutated
  });
});
