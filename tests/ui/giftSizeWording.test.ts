import { describe, expect, it } from "vitest";

import { applyAddenda, BLOG_ADDENDA, BLOG_POST_OVERRIDES, BLOG_REWRITES } from "@/lib/blogAddenda";
import { faqPageJsonLd, faqsFor } from "@/lib/blogFaq";
import { giftGuideFaqs } from "@/lib/giftGuide";

// Live stored (Supabase) text, copied from prod on 2026-12-14.
const LM = "last-minute-golf-gifts";
const PACKAGE = "The gift that isn't one package";
const GUESS = "How to guess his size";
const FAQ = "Last-minute golf gift questions";
const FAST = "Fast picks from the gift guide";
const livePackage = "You choose Reserve Classic or Reserve Signature, pick a length, and add his usual sizes and a note. Not sure of a size? Pick the one he usually wears. He can update his sizes and address before each season, so a guess today isn't locked in.";
const liveGuess = "If it misses, unworn pieces with tags attached can be returned within 30 days of delivery, and size exchanges are free. With Gift a Season, sizing is even simpler: he can update his sizes before each season.";
const liveSizeFaq = { question: "What if I don't know his size?", answer: "Pick his usual size. He can update his sizes before each season. For single pieces from the gift guide, unworn items with tags attached can be returned within 30 days of delivery." };
const liveFast = "If you want something he can open, go straight to our [golf gifts for men](/shop/gifts). The guide puts in-stock pieces first and lists the sizes available on every card. Pieces marked Restocking may not arrive by Christmas, so skip those if timing matters. Check the order-by date at the top of the gift guide before you order a piece for under the tree.";
const liveLetter = "Every season a Mully stylist picks a few pieces for him: apparel and accessories, in his sizes, including a few he might not have picked himself. You choose his usual sizes when you order, and he can update them before each season after that.";

const STALE = /update (his|their|them|sizes)|before each season/i;
const BEFORE = new Date("2026-12-14T18:00:00Z");
const AFTER = new Date("2026-12-15T06:00:00Z");

function lmSections() {
  return [
    { heading: PACKAGE, paragraphs: [livePackage] },
    { heading: FAST, paragraphs: [liveFast] },
    { heading: GUESS, paragraphs: [liveGuess] },
    { heading: FAQ, paragraphs: [], faq: [liveSizeFaq] },
  ];
}
const para = (out: ReturnType<typeof applyAddenda>, h: string) => out.find((s) => s.heading === h)!.paragraphs.join(" ");

describe("CRO gift copy standard: no 'update sizes before each season' (Dec 14, 2026)", () => {
  it("last-minute post: the three stored spots use the new wording, before and after the cutoff", () => {
    for (const now of [BEFORE, AFTER]) {
      const out = applyAddenda(LM, lmSections(), now);
      expect(para(out, PACKAGE)).toContain("Not sure of a size? Pick the one he usually wears. A Mully stylist picks for his fit, and size exchanges are free.");
      expect(para(out, GUESS)).toBe("If it misses, unworn pieces with tags attached can be returned within 30 days of delivery, and size exchanges are free. With Gift a Season, a Mully stylist picks for his fit, and size exchanges are free too.");
      const faq = out.find((s) => s.heading === FAQ)!.faq!;
      expect(faq[0].answer).toBe("Pick his usual size. A Mully stylist picks for his fit, and size exchanges are free. For single pieces from the gift guide, unworn items with tags attached can be returned within 30 days of delivery.");
      for (const s of out) expect(`${s.paragraphs.join(" ")} ${JSON.stringify(s.faq ?? [])}`).not.toMatch(STALE);
    }
  });

  it("the FAQPage JSON-LD carries the new size answer", () => {
    const ld = faqPageJsonLd(faqsFor(applyAddenda(LM, lmSections(), BEFORE)))!;
    const size = ld.mainEntity.find((e) => e.name === liveSizeFaq.question)!;
    expect(size.acceptedAnswer.text).toContain("A Mully stylist picks for his fit, and size exchanges are free.");
    expect(JSON.stringify(ld)).not.toMatch(STALE);
  });

  it("does not mutate the stored sections", () => {
    const sections = lmSections();
    applyAddenda(LM, sections, BEFORE);
    expect(sections[0].paragraphs[0]).toBe(livePackage);
    expect(sections[3].faq![0]).toEqual(liveSizeFaq);
  });

  it("key points: the size highlight is replaced, the other two kept", () => {
    expect(BLOG_POST_OVERRIDES[LM]?.highlights).toEqual([
      "Gift a Season: 1, 2 or 4 seasons of Mully Reserve, paid once, never renews",
      "A Mully stylist picks for his fit, and size exchanges are free",
      "Fast picks from the gift guide, plus how to guess his size",
    ]);
  });

  it("Restocking line: kept before the cutoff, gone after it (#504 rewrite)", () => {
    expect(para(applyAddenda(LM, lmSections(), BEFORE), FAST)).toContain("Pieces marked Restocking may not arrive by Christmas");
    const after = applyAddenda(LM, lmSections(), AFTER).find((s) => s.heading === FAST)!.paragraphs;
    expect(after.join(" ")).not.toMatch(/Restocking|by Christmas|order-by/);
    expect(after[0]).toBe("If you want something he can open, go straight to our [golf gifts for men](/shop/gifts). The guide puts in-stock pieces first and lists the sizes available on every card.");
  });

  it("gift-a-season Letter: stored sentence rewritten", () => {
    const out = applyAddenda("gift-a-season-golf-gifts-augusta-thanksgiving-november-2026", [{ heading: "The gift that keeps showing up", paragraphs: [liveLetter] }], BEFORE);
    expect(out[0].paragraphs[0]).toBe("Every season a Mully stylist picks a few pieces for him: apparel and accessories, in his sizes, including a few he might not have picked himself. You choose his usual sizes when you order. A Mully stylist picks for his fit, and size exchanges are free.");
  });

  it("coded copy: comparison FAQ, gift guide FAQ and every addendum, rewrite and override are clean", () => {
    const all = JSON.stringify([BLOG_ADDENDA, BLOG_POST_OVERRIDES, giftGuideFaqs(BEFORE), giftGuideFaqs(AFTER)]);
    expect(all).not.toMatch(STALE);
    const to = Object.values(BLOG_REWRITES).flat().map((r) => r.to).join(" ");
    expect(to).not.toMatch(/[\u2013\u2014]|update|before each season|\bbox\b|\$\d/i);
  });
});
