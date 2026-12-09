import { describe, expect, it } from "vitest";
import {
  MIN_SOURCED_RULES,
  OUTFIT_MAX,
  STYLIST_CTA,
  STYLIST_PANEL,
  WEAR_GUIDES,
  WEAR_GUIDE_HUBS,
  WEAR_GUIDE_HUB_PATHS,
  WEAR_GUIDE_PATHS,
  formatCheckedOn,
  guideArticleJsonLd,
  guideBreadcrumbJsonLd,
  guideCopy,
  guideFaqJsonLd,
  guideItemListJsonLd,
  hubJsonLd,
  latestCheckedOn,
  referrerClass,
  selectOutfit,
  sourceById,
  type OutfitSlot,
} from "../../src/lib/wearGuides";

const BANNED = /[\u2014\u2013]|--|mullybox|\bbox(es)?\b|waterproof|typically|free shipping|ships? (in|by|on)|cancel|\bships\b|\$\s?\d/i;

describe("wear guides copy rules", () => {
  for (const g of WEAR_GUIDES) {
    it(`${g.slug}: follows the Mully copy rules`, () => {
      expect(guideCopy(g)).not.toMatch(BANNED);
      expect(g.title.length).toBeLessThanOrEqual(60);
      expect(g.description.length).toBeLessThanOrEqual(160);
      const sentences = g.answer.split(/(?<=\.)\s+/).length;
      expect(sentences).toBeGreaterThanOrEqual(2);
      expect(sentences).toBeLessThanOrEqual(4);
      expect(g.answer.split(/\s+/).length).toBeLessThanOrEqual(75);
      expect(g.faqs.length).toBeGreaterThanOrEqual(3);
      expect(g.faqs.length).toBeLessThanOrEqual(5);
      for (const f of g.faqs) if (f.link) expect(f.a).toContain(f.link.text);
      expect(g.path).toBe(`${g.kind === "dress-code" ? "/guides/dress-code" : "/guides/what-to-wear"}/${g.slug}`);
      expect(g.updatedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    if (g.kind === "dress-code") {
      it(`${g.slug}: publishes only with at least ${MIN_SOURCED_RULES} sourced rules`, () => {
        const sourced = (g.rules ?? []).filter((r) => sourceById(g, r.sourceId));
        expect(sourced.length).toBeGreaterThanOrEqual(MIN_SOURCED_RULES);
        expect(g.course?.officialUrl).toMatch(/^https:\/\//);
        for (const s of g.sources) expect(s.checkedOn).toBe("2026-12-07");
      });
    }

    it(`${g.slug}: every rules row cites a club source with a quote and a date`, () => {
      for (const r of g.rules ?? []) {
        const src = sourceById(g, r.sourceId);
        expect(src, r.area).toBeDefined();
        expect(src!.url).toMatch(/^https:\/\//);
        expect(src!.quote.length).toBeGreaterThan(20);
        expect(src!.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
      for (const s of g.sections) if (s.quoteSourceId) expect(sourceById(g, s.quoteSourceId)).toBeDefined();
    });

    it(`${g.slug}: internal guide links resolve`, () => {
      const known = new Set([...WEAR_GUIDE_PATHS, ...WEAR_GUIDE_HUB_PATHS]);
      const links = [...g.related.map((r) => r.href), ...g.faqs.flatMap((f) => (f.link ? [f.link.href] : []))];
      for (const href of links) if (href.startsWith("/guides")) expect(known.has(href), href).toBe(true);
      expect(links.some((h) => h === "/subscription")).toBe(false); // the CTA owns /subscription
    });
  }

  it("dress code pages follow the source wording (Pebble Beach)", () => {
    const pb = WEAR_GUIDES.find((g) => g.slug === "pebble-beach")!;
    const quote = sourceById(pb, "pb-dress")!.quote;
    expect(quote).toContain("guests are asked to wear a golf shirt and equivalent outerwear");
    expect(quote).toContain("not denim, cargo, or sweats");
    expect(pb.rules!.find((r) => r.area === "Shoes")!.strength).toBe("recommended, not required");
    expect(pb.sections.some((s) => s.heading === "Spyglass Hill")).toBe(true);
    expect(latestCheckedOn(pb)).toBe("2026-12-07");
    expect(formatCheckedOn("2026-12-07")).toBe("Dec 7, 2026");
  });

  it("uses one stylist panel on every page, inside the copy rules", () => {
    expect(STYLIST_PANEL.body).toContain("one curated shipment each season");
    expect(`${STYLIST_PANEL.heading} ${STYLIST_PANEL.body}`).not.toMatch(BANNED);
    for (const g of WEAR_GUIDES) expect(guideCopy(g)).toContain(STYLIST_PANEL.body);
    for (const g of WEAR_GUIDES) expect("stylistCta" in g).toBe(false);
  });

  it("rain and wind pages say water-repellent, never stronger", () => {
    const rain = WEAR_GUIDES.find((g) => g.slug === "golf-in-the-rain")!;
    const wind = WEAR_GUIDES.find((g) => g.slug === "golf-in-the-wind")!;
    expect(guideCopy(rain)).toMatch(/water-repellent/);
    for (const g of [rain, wind]) expect(guideCopy(g)).not.toMatch(/waterproof|windproof|rainproof/i);
    // Only products whose own copy supports the claim fill the rain slots.
    expect(rain.outfit.slots.find((s) => s.slot === "outer")!.handles).toEqual(["rhone-voyage-down-vest"]);
  });

  it("has one CTA label and the right paths", () => {
    expect(STYLIST_CTA).toEqual({ label: "Get a stylist-picked Reserve", href: "/subscription" });
    expect(WEAR_GUIDE_PATHS.length).toBe(16);
    expect(new Set(WEAR_GUIDE_PATHS).size).toBe(16);
    expect(WEAR_GUIDES.filter((g) => g.kind === "dress-code").length).toBe(10);
    expect(WEAR_GUIDES.filter((g) => g.kind === "weather").length).toBe(6);
    expect(WEAR_GUIDE_PATHS).toContain("/guides/dress-code/pebble-beach");
    expect(WEAR_GUIDE_PATHS).toContain("/guides/what-to-wear/golf-in-50-degrees");
    expect(WEAR_GUIDE_HUB_PATHS).toEqual(["/guides/dress-code", "/guides/what-to-wear"]);
    for (const h of Object.values(WEAR_GUIDE_HUBS)) {
      expect(`${h.title} ${h.description} ${h.intro}`).not.toMatch(BANNED);
      expect(h.title.length).toBeLessThanOrEqual(60);
    }
  });
});

const variant = (inStock: boolean, sale = true) => ({ id: "v", title: "M", price: 100, reservePrice: 85, availableForSale: sale, currentlyNotInStock: !inStock, selectedOptions: [] });
const card = (slug: string, type: string, inStock: boolean, sale = true) => ({ slug, collection: type, variants: [variant(inStock, sale)] });

const slots: OutfitSlot[] = [
  { slot: "base", label: "Base", collection: "shop-tops", productTypes: ["Long Sleeve Polo", "Polo"], max: 1 },
  { slot: "mid", label: "Mid", collection: "shop-outerwear", productTypes: ["Quarter Zip"], max: 1 },
  { slot: "outer", label: "Outer", collection: "shop-outerwear", productTypes: ["Vest"], max: 1 },
  { slot: "bottoms", label: "Bottoms", collection: "shop-bottoms", productTypes: ["Pants"], max: 1 },
];

describe("outfit selection", () => {
  it("skips sold-out and pre-order items, keeps slot type order and caps at 4", () => {
    const picks = selectOutfit(slots, {
      "shop-tops": [card("polo", "Polo", true), card("ls-preorder", "Long Sleeve Polo", false), card("ls", "Long Sleeve Polo", true)],
      "shop-outerwear": [card("vest-sold", "Vest", false, false), card("vest", "Vest", true), card("qz", "Quarter Zip", true)],
      "shop-bottoms": [card("pants", "Pants", true), card("pants2", "Pants", true)],
    });
    expect(picks.map((p) => p.card.slug)).toEqual(["ls", "qz", "vest", "pants"]);
    expect(picks.length).toBeLessThanOrEqual(OUTFIT_MAX);
  });

  it("never repeats a product (one card per product)", () => {
    const picks = selectOutfit(slots, {
      "shop-tops": [card("polo", "Polo", true), { ...card("polo", "Polo", true) }],
      "shop-outerwear": [card("qz", "Quarter Zip", true), card("vest", "Vest", true)],
      "shop-bottoms": [],
    });
    expect(picks.map((p) => p.card.slug)).toEqual(["polo", "qz", "vest"]);
  });

  it("hides the block when fewer than 3 pieces are in stock", () => {
    const picks = selectOutfit(slots, {
      "shop-tops": [card("polo", "Polo", true)],
      "shop-outerwear": [card("vest", "Vest", false), card("qz", "Quarter Zip", false)],
      "shop-bottoms": [card("pants", "Pants", true)],
    });
    expect(picks).toEqual([]);
  });

  it("prefers listed handles but falls back to the rest of the type", () => {
    const pref: OutfitSlot[] = [{ ...slots[0], productTypes: ["Polo"], prefer: ["b"] }, ...slots.slice(1)];
    const cardsBy = (bIn: boolean) => ({
      "shop-tops": [card("a", "Polo", true), card("b", "Polo", bIn)],
      "shop-outerwear": [card("qz", "Quarter Zip", true), card("vest", "Vest", true)],
      "shop-bottoms": [card("pants", "Pants", true)],
    });
    expect(selectOutfit(pref, cardsBy(true)).map((p) => p.card.slug)).toEqual(["b", "qz", "vest", "pants"]);
    expect(selectOutfit(pref, cardsBy(false)).map((p) => p.card.slug)).toEqual(["a", "qz", "vest", "pants"]);
  });

  it("course outfits vary by climate and prefer different products per page", () => {
    const courses = WEAR_GUIDES.filter((g) => g.kind === "dress-code");
    const sets = courses.map((g) => g.outfit.slots.flatMap((s) => s.prefer ?? []).sort().join(","));
    expect(new Set(sets).size).toBe(courses.length);
    for (const g of courses) {
      const n = g.outfit.slots.reduce((t, s) => t + s.max, 0);
      expect(n, g.slug).toBeGreaterThanOrEqual(3);
      expect(n, g.slug).toBeLessThanOrEqual(OUTFIT_MAX);
      for (const s of g.outfit.slots) expect(s.handles, g.slug).toBeUndefined();
    }
    const warm = ["pga-west", "tpc-scottsdale", "tpc-sawgrass", "harbour-town"];
    for (const slug of warm) {
      const g = courses.find((c) => c.slug === slug)!;
      expect(g.outfit.slots.find((s) => s.slot === "base")!.max, slug).toBe(2);
      expect(g.outfit.slots.some((s) => s.slot === "outer"), slug).toBe(false);
    }
    for (const slug of ["pebble-beach", "bandon-dunes", "pasatiempo", "kiawah-island"]) {
      const g = courses.find((c) => c.slug === slug)!;
      expect(g.outfit.slots.map((s) => s.slot), slug).toEqual(["base", "mid", "outer", "bottoms"]);
    }
  });

  it("ranks by handle order when a slot lists handles", () => {
    const withHandles: OutfitSlot[] = [
      { ...slots[0], productTypes: ["Polo"], handles: ["b", "missing"] },
      ...slots.slice(1),
    ];
    const picks = selectOutfit(withHandles, {
      "shop-tops": [card("a", "Polo", true), card("b", "Polo", true)],
      "shop-outerwear": [card("qz", "Quarter Zip", true), card("vest", "Vest", true)],
      "shop-bottoms": [card("pants", "Pants", true)],
    });
    expect(picks.map((p) => p.card.slug)).toEqual(["b", "qz", "vest", "pants"]);
    const none = selectOutfit([{ ...slots[0], handles: ["sold"] }, ...slots.slice(1)], {
      "shop-tops": [card("sold", "Polo", false), card("a", "Polo", true)],
      "shop-outerwear": [card("qz", "Quarter Zip", true), card("vest", "Vest", true)],
      "shop-bottoms": [card("pants", "Pants", true)],
    });
    expect(none.map((p) => p.card.slug)).toEqual(["qz", "vest", "pants"]);
  });
});

describe("wear guide structured data", () => {
  const pb = WEAR_GUIDES.find((g) => g.slug === "pebble-beach")!;
  const w50 = WEAR_GUIDES.find((g) => g.slug === "golf-in-50-degrees")!;
  it("builds Article, Breadcrumb and FAQ from the config", () => {
    const art = guideArticleJsonLd(pb);
    expect(art["@type"]).toBe("Article");
    expect(art.dateModified).toBe("2026-12-07");
    expect(art.about).toEqual({ "@type": "GolfCourse", name: "Pebble Beach Golf Links", sameAs: pb.course!.officialUrl });
    expect(art.citation).toEqual([pb.course!.officialUrl]);
    expect(JSON.stringify(art)).not.toMatch(/"image"|"logo"/);
    expect(guideArticleJsonLd(w50).citation).toBeUndefined();
    expect(guideBreadcrumbJsonLd(pb).itemListElement.map((i) => i.item)).toEqual([
      "https://www.mymully.com/", "https://www.mymully.com/guides/dress-code", "https://www.mymully.com/guides/dress-code/pebble-beach",
    ]);
    const faq = guideFaqJsonLd(pb);
    expect(faq.mainEntity.map((q) => q.name)).toEqual(pb.faqs.map((f) => f.q));
  });
  it("lists only the rendered products, without prices", () => {
    const list = guideItemListJsonLd(w50, [{ slug: "a", name: "Polo", brand: "Rhone" }]);
    expect(list.numberOfItems).toBe(1);
    expect(list.itemListElement[0]).toEqual({ "@type": "ListItem", position: 1, url: "https://www.mymully.com/shop/a", name: "Rhone Polo" });
    expect(JSON.stringify(list)).not.toMatch(/price/i);
  });
  it("hub CollectionPage lists its guides", () => {
    expect(hubJsonLd("dress-code").mainEntity.itemListElement.map((i) => i.url)).toHaveLength(10);
    expect(hubJsonLd("weather").mainEntity.itemListElement).toHaveLength(6);
  });
});

describe("referrerClass", () => {
  it("classifies sources", () => {
    expect(referrerClass("https://www.google.com/")).toBe("google");
    expect(referrerClass("https://chatgpt.com/")).toBe("ai");
    expect(referrerClass("", "chatgpt.com")).toBe("ai");
    expect(referrerClass("https://www.perplexity.ai/search")).toBe("ai");
    expect(referrerClass("https://www.pinterest.com/pin/1")).toBe("pinterest");
    expect(referrerClass("https://old.reddit.com/r/golf")).toBe("reddit");
    expect(referrerClass("")).toBe("direct");
    expect(referrerClass("https://www.mymully.com/blog")).toBe("internal");
    expect(referrerClass("https://example.com")).toBe("other");
  });
});
