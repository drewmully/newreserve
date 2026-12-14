/**
 * s33: /blog/last-minute-golf-gifts before and after the gift guide's
 * Christmas order-by date (Dec 14 end of day ET). The page is force-dynamic,
 * so applyAddenda and endIntentFor run on every request.
 */
import { describe, expect, it } from "vitest";
import type { BlogSection } from "@/app/blog/posts";
import { applyAddenda } from "@/lib/blogAddenda";
import { BLOG_COMMERCE, endCopyFor, endIntentFor, isGiftLead, primaryMoneyPage, productHandlesFor } from "@/lib/blogCommerce";
import { faqPageJsonLd, faqsFor } from "@/lib/blogFaq";

const SLUG = "last-minute-golf-gifts";
const BEFORE = new Date("2026-12-14T17:00:00Z");
const AFTER = new Date("2026-12-15T06:00:00Z");
const XMAS = new Date("2026-12-25T20:00:00Z");
const JAN = new Date("2027-01-05T17:00:00Z");
const STALE = /order.by|arrive by Christmas|Christmas delivery|under the tree|Dec(ember)? 14/i;

const PACKAGE = "The gift that isn't one package";
const PICKS = "Fast picks from the gift guide";
const PICKS_P1 =
  "If you want something he can open, go straight to our [golf gifts for men](/shop/gifts). The guide puts in-stock pieces first and lists the sizes available on every card. Pieces marked Restocking may not arrive by Christmas, so skip those if timing matters. Check the order-by date at the top of the gift guide before you order a piece for under the tree.";

/** The live blog_posts sections (Supabase), trimmed to what s33 touches. */
const LIVE: BlogSection[] = [
  {
    heading: PACKAGE,
    paragraphs: [
      "A last-minute gift has one weak point: it has to be a single thing, and that thing has to show up. [Gift a Season](/lp/gift-season) moves most of the gift into the year ahead. It is a prepaid run of Mully Reserve for 1, 2 or 4 seasons. You pay once, and it never renews.",
    ],
  },
  {
    heading: PICKS,
    paragraphs: [
      PICKS_P1,
      "The [Olydoe Merino Ponte Vest](/shop/olydoe-merino-ponte-vest) is the piece golfers bought most this fall.",
      "Shopping to a number? The guide splits into [golf gifts under $100](/shop/gifts/under-100), [$100 to $150](/shop/gifts/100-to-150) and [$150 to $250](/shop/gifts/150-to-250).",
    ],
  },
  {
    heading: "Last-minute golf gift questions",
    paragraphs: [],
    faq: [{ question: "What is a good last-minute gift for a golfer?", answer: "[Gift a Season](/lp/gift-season) from Mully." }],
  } as BlogSection,
];

const text = (s: BlogSection[]) => JSON.stringify(s);
const section = (s: BlogSection[], h: string) => s.find((x) => x.heading === h)!;

describe("last-minute golf gifts post", () => {
  it("before the cutoff: live copy unchanged plus the stocking stuffer link", () => {
    const out = applyAddenda(SLUG, LIVE, BEFORE);
    expect(section(out, PICKS).paragraphs[0]).toBe(PICKS_P1);
    expect(section(out, PACKAGE).paragraphs).toEqual(LIVE[0].paragraphs);
    expect(text(out)).toContain("/shop/gifts/under-100#stocking-stuffers");
    expect(endIntentFor(SLUG, "Guides", BLOG_COMMERCE[SLUG], BEFORE)).toBe("gifts");
    expect(primaryMoneyPage("gifts", { giftLead: isGiftLead(BEFORE, "2026-12-14") })).toBe("gift-season");
  });

  it("after the cutoff: no dated or Christmas-delivery lines, Gift a Season leads", () => {
    const out = applyAddenda(SLUG, LIVE, AFTER);
    expect(text(out)).not.toMatch(STALE);
    expect(section(out, PICKS).paragraphs[0]).toBe(
      "If you want something he can open, go straight to our [golf gifts for men](/shop/gifts). The guide puts in-stock pieces first and lists the sizes available on every card.",
    );
    expect(section(out, PACKAGE).paragraphs[0]).toBe(
      "Past the Christmas shipping cutoff? [Gift a Season](/lp/gift-season) is the gift to give now. Add his sizes and a gift message when you order, and season 1 ships once your order is placed. On the day, tell him a season of Mully Reserve is coming, picked by a Mully stylist for his fit.",
    );
    // No digital-delivery promise: checkout sends nothing to the recipient at purchase.
    expect(text(out)).not.toMatch(/email (him|them|the recipient)|instant|printable|e-?gift|deliver(ed|s) (today|instantly)/i);
    expect(text(out)).not.toMatch(/\bbox\b|\u2014/i);
    // Real product and price-tier links stay, so the live in-stock rows keep their handles.
    expect(productHandlesFor(out, BLOG_COMMERCE[SLUG])).toContain("olydoe-merino-ponte-vest");
    for (const href of ["/shop/gifts)", "/shop/gifts/under-100)", "/shop/gifts/100-to-150)", "/shop/gifts/150-to-250)"]) expect(text(out)).toContain(href);
    // One next step: Gift a Season, from the gift lead (s35, last-minute ready)
    // and, if that is ever switched off, from intentAfterGiftCutoff.
    expect(isGiftLead(AFTER, "2026-12-14")).toBe(true);
    expect(isGiftLead(AFTER, "2026-12-14", false)).toBe(false);
    const page = primaryMoneyPage(endIntentFor(SLUG, "Guides", BLOG_COMMERCE[SLUG], AFTER), { giftLead: false });
    expect(page).toBe("gift-season");
    expect(endCopyFor(page).href).toBe("/lp/gift-season");
    // FAQ JSON-LD still parses.
    const ld = faqPageJsonLd(faqsFor(out));
    expect(JSON.parse(JSON.stringify(ld))).toMatchObject({ "@type": "FAQPage" });
  });

  it("through Christmas Day the lead stays, then the dated lines stay removed", () => {
    expect(section(applyAddenda(SLUG, LIVE, XMAS), PACKAGE).paragraphs[0]).toMatch(/^Past the Christmas shipping cutoff\?/);
    expect(endIntentFor(SLUG, "Guides", BLOG_COMMERCE[SLUG], XMAS)).toBe("gift-season");
    const jan = applyAddenda(SLUG, LIVE, JAN);
    expect(text(jan)).not.toMatch(STALE);
    expect(section(jan, PACKAGE).paragraphs).toEqual(LIVE[0].paragraphs);
    expect(endIntentFor(SLUG, "Guides", BLOG_COMMERCE[SLUG], JAN)).toBe("gifts");
  });

  it("does not mutate the input or the shared addenda", () => {
    const copy = JSON.parse(JSON.stringify(LIVE));
    applyAddenda(SLUG, LIVE, AFTER);
    applyAddenda(SLUG, LIVE, AFTER);
    expect(LIVE).toEqual(copy);
    expect(section(applyAddenda(SLUG, LIVE, AFTER), PACKAGE).paragraphs).toHaveLength(2);
  });
});
