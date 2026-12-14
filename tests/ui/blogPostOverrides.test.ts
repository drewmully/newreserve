import { describe, expect, it } from "vitest";

import { applyAddenda, BLOG_ADDENDA, BLOG_POST_OVERRIDES } from "@/lib/blogAddenda";
import { faqPageJsonLd, faqsFor } from "@/lib/blogFaq";
import { GIFT_POST_CUTOFF_NOTIFY_LINE } from "@/lib/giftGuideDates";

function overrideText(slug: string): string {
  const o = BLOG_POST_OVERRIDES[slug] ?? {};
  return [o.intro ?? "", ...(o.highlights ?? []), o.closing ?? ""].join(" ");
}

function addendaText(slug: string): string {
  return JSON.stringify(BLOG_ADDENDA[slug] ?? []);
}

describe("blog post overrides", () => {
  it("Rhone Commuter pants post drops the savings claim and the plain onboarding URL", () => {
    const slug = "best-golf-pants-2026-rhone-commuter";
    const closing = BLOG_POST_OVERRIDES[slug]?.closing ?? "";
    expect(closing).toContain("start with Rhone and get the fit right");
    expect(closing).toContain("[Mully Reserve](/subscription)");
    const text = `${overrideText(slug)} ${addendaText(slug)}`;
    expect(text).not.toMatch(/\$\d/);
    expect(text).not.toMatch(/saving/i);
    expect(text).not.toMatch(/onboarding/i);
    expect(text).not.toMatch(/Reserve pricing/i);
    expect(text).not.toMatch(/\bbox\b/i);
    expect(text).not.toMatch(/[\u2013\u2014]/);
  });
});

const MONEY_CLAIM_SLUGS = [
  "best-golf-pants-2026-rhone-commuter",
  "best-golf-belt-2026-braided-leather-stretch",
  "best-golf-rain-gear-for-spring-2026",
  "best-golf-rain-jacket-forresters-rainshedder-guide",
  "best-golf-shorts-2026",
  "best-golf-windbreaker-forresters-windblocker-2026",
  "golf-capsule-wardrobe-12-essential-pieces",
  "golf-quarter-zip-vs-hoodie",
  "golf-trip-carry-on-essentials-2026",
  "major-week-layering-system-golf-2026",
  "mully-pro-shop-may-2026-refresh",
  "pinehurst-golf-trip-packing-list-spring-2026",
  "private-golf-club-membership-cost-2026",
  "the-reserve-edit-golf-trip-packing-list-2026",
  "what-to-wear-golf-tournament-spectator-men",
  "what-to-wear-private-golf-club-dress-code",
];

const CLAIM = /onboarding|\$\d{3}\+|sav\w* \$\d|\d+ or more annually|reserve[- ]pricing|members-only pric|starts? free|[\u2013\u2014]/i;

describe("money-claim cleanup (Dec 2026)", () => {
  it.each(MONEY_CLAIM_SLUGS)("%s closing links Mully Reserve to /subscription with no savings or pricing claim", (slug) => {
    const closing = BLOG_POST_OVERRIDES[slug]?.closing ?? "";
    expect(closing).toContain("[Mully Reserve](/subscription)");
    expect(closing).not.toMatch(CLAIM);
    expect(closing).not.toMatch(/\bbox\b/i);
  });

  it.each(MONEY_CLAIM_SLUGS)("%s addenda carry no savings or pricing claim", (slug) => {
    expect(addendaText(slug)).not.toMatch(CLAIM);
  });

  it("replace addenda swap the claim paragraphs and keep the rest", () => {
    const heading = "The pieces we passed on";
    const out = applyAddenda("mully-pro-shop-may-2026-refresh", [
      { heading, paragraphs: ["old one", "old two"] },
      { heading: "Other", paragraphs: ["kept"] },
    ]);
    expect(out[0].paragraphs).toHaveLength(2);
    expect(out[0].paragraphs.join(" ")).toContain("did not work for the shop");
    expect(out[1].paragraphs).toEqual(["kept"]);
  });
});

describe("no hard-coded prices (Dec 2026)", () => {
  const PRICE_SLUGS = [
    "golf-capsule-wardrobe-12-essential-pieces",
    "what-to-wear-private-golf-club-dress-code",
    "greyson-vs-peter-millar-golf-comparison",
  ];
  // Price-band collection labels such as "golf gifts under $100" are category names, not prices.
  const PRICE = /\$\d(?![\d,]*\]\(\/shop\/gifts\/under-)/;

  it.each(PRICE_SLUGS)("%s overrides and addenda carry no hard-coded price", (slug) => {
    const text = `${overrideText(slug)} ${addendaText(slug).replace(/under \$100\]\(\/shop\/gifts\/under-100\)/g, "")}`;
    expect(text).not.toMatch(PRICE);
    expect(text).not.toMatch(/[\u2013\u2014]/);
  });

  it("capsule replace addenda run before the Outer Layer category link append", () => {
    const heading = "The Outer Layer: Quarter-Zip and Vest";
    const out = applyAddenda("golf-capsule-wardrobe-12-essential-pieces", [{ heading, paragraphs: ["stored with Price: $125 to $148."] }]);
    const paras = out.find((s) => s.heading === heading)!.paragraphs;
    expect(paras.join(" ")).not.toMatch(/\$\d/);
    expect(paras[paras.length - 1]).toContain("[golf vests for men](/shop/vests)");
  });
});

describe("applyAddenda purity", () => {
  it("does not grow inserted sections across renders", () => {
    const slug = "greyson-vs-peter-millar-golf-comparison";
    const before = JSON.stringify(BLOG_ADDENDA[slug]);
    const render = () => applyAddenda(slug, [{ heading: "Specific Models Worth Knowing", paragraphs: ["stored"] }]);
    const first = render();
    const second = render();
    const third = render();
    expect(second).toEqual(first);
    expect(third).toEqual(first);
    expect(JSON.stringify(BLOG_ADDENDA[slug])).toBe(before);
    const brands = first.find((s) => s.heading === "Brands like Peter Millar")!;
    expect(brands.paragraphs.filter((p) => p.startsWith("Shopping for a Peter Millar fan?"))).toHaveLength(1);
  });
});

describe("last-minute gift note (Dec 14, 2026)", () => {
  const slug = "last-minute-golf-gifts";
  const heading = "Last-minute golf gift questions";
  const stored = [{ question: "What is a good last-minute gift for a golfer?", answer: "Gift a Season from Mully." }];
  const Q = "Can I still give Mully Reserve if Christmas is tomorrow?";
  // CRO-approved wording (#510): 1-season gifts can't update sizes later.
  const A = "Yes. Order Gift a Season and choose 'Email them a gift note' with the date you want. We email them a note that day. A Mully stylist picks for their fit, and size exchanges are free.";

  it("closing keeps the stored line and adds the /lp/gift-season last-minute line", () => {
    const closing = BLOG_POST_OVERRIDES[slug]?.closing ?? "";
    expect(closing).toBe(`Short on time? Give the seasons and let a Mully stylist handle the rest: [Gift a Season](/lp/gift-season). ${GIFT_POST_CUTOFF_NOTIFY_LINE}`);
    expect(GIFT_POST_CUTOFF_NOTIFY_LINE).toBe("Giving it last minute? Email them a gift note on the day you pick.");
  });

  it("appends the Christmas-is-tomorrow Q&A to the post FAQ and its FAQPage JSON-LD, without mutating stored data", () => {
    const sections = [{ heading, paragraphs: [], faq: stored }];
    const out = applyAddenda(slug, sections);
    const again = applyAddenda(slug, sections);
    expect(stored).toHaveLength(1);
    expect(again).toEqual(out);
    const faqs = faqsFor(out);
    expect(faqs.map((f) => f.question)).toEqual([stored[0].question, Q]);
    const ld = faqPageJsonLd(faqs)!;
    expect(ld["@type"]).toBe("FAQPage");
    expect(ld.mainEntity[1]).toEqual({
      "@type": "Question",
      name: Q,
      acceptedAnswer: { "@type": "Answer", text: A },
    });
  });

  it("follows the gift copy rules", () => {
    const faq = (BLOG_ADDENDA[slug] ?? []).filter((a) => a.kind === "faq");
    expect(faq).toHaveLength(1);
    const text = `${BLOG_POST_OVERRIDES[slug]?.closing} ${JSON.stringify(faq)}`;
    expect(text).not.toMatch(/[\u2013\u2014]/);
    expect(text).not.toMatch(/\bbox\b|no reveal|cancel|business days|ships? (by|in)|arrive|by Christmas|\$\d/i);
    expect(text).toContain("Email them a gift note");
    expect(text).not.toMatch(/update (their|his) sizes/i);
  });
});
