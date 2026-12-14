import { describe, expect, it } from "vitest";
import { BLOG_ADDENDA } from "../../src/lib/blogAddenda";
import { SHOP_CATEGORY_PAGES } from "../../src/lib/shopCategoryPages";
import { WEAR_GUIDE_HUB_PATHS, WEAR_GUIDE_PATHS } from "../../src/lib/wearGuides";

const KNOWN = new Set([...WEAR_GUIDE_PATHS, ...WEAR_GUIDE_HUB_PATHS]);
const BANNED = /[\u2014\u2013]|--|mullybox|\bbox(es)?\b|waterproof|typically|free shipping|cancel/i;
const SEEDED = [
  "what-to-wear-private-golf-club-dress-code",
  "what-to-wear-golfing-in-spring",
  "major-week-layering-system-golf-2026",
  "golf-quarter-zip-vs-hoodie",
];

function guideLinks(text: string): string[] {
  return [...text.matchAll(/\]\((\/guides[^)]*)\)/g)].map((m) => m[1]);
}

describe("wear guide seeding links", () => {
  for (const slug of SEEDED) {
    it(`${slug}: links at least one guide, and every guide link resolves`, () => {
      const adds = BLOG_ADDENDA[slug] ?? [];
      const paras = adds.flatMap((a) => (a.kind === "section" ? a.section.paragraphs : a.kind === "faq" ? a.items.map((f) => f.answer) : a.paragraphs));
      const links = paras.flatMap(guideLinks);
      expect(links.length).toBeGreaterThan(0);
      for (const l of links) expect(KNOWN.has(l), l).toBe(true);
      for (const p of paras.filter((t) => t.includes("/guides"))) expect(p).not.toMatch(BANNED);
    });
  }

  it("shop vests and quarter-zips link a weather guide that exists", () => {
    for (const key of ["vests", "quarter-zips"] as const) {
      const hrefs = SHOP_CATEGORY_PAGES[key].related.map((r) => r.href).filter((h) => h.startsWith("/guides"));
      expect(hrefs.length).toBe(1);
      for (const h of hrefs) expect(KNOWN.has(h)).toBe(true);
    }
  });
});
