import { describe, expect, it } from "vitest";
import {
  UNVERIFIED_IMAGE_FILES,
  isUnverifiedImage,
  verifiedImageList,
  verifiedImageUrl,
  verifiedProduct,
  guideCardPhoto,
} from "../../src/lib/unverifiedImages";
import { buildColorCards } from "../../src/lib/shopColorCards";
import { WEATHER_GUIDES } from "../../src/lib/wearGuideWeather";
import { DRESS_CODE_GUIDES } from "../../src/lib/wearGuideCourses";
import type { ShopifyProduct } from "../../src/lib/shopify";

const CDN = "https://cdn.shopify.com/s/files/1/0561/0530/4256/files/";

describe("unverified Shopify Files images", () => {
  it("lists the files the CMO pulled", () => {
    expect([...UNVERIFIED_IMAGE_FILES].sort()).toEqual([
      "dld-s-3.jpg",
      "dld-s-4.jpg",
      "dld-ug-1.jpg",
      "mully-fall-2026-22.jpg",
      "mully-fall-2026-36.jpg",
      "mully-fall-2026-41.jpg",
      "ols-o-1.jpg",
      "oqz-hg-1.jpg",
      "qg-bristol-navy-01.jpg",
      "rcp-tno-2.jpg",
      "rcp-tno-3.jpg",
      "rcp-tno-4.jpg",
      "rcp-tno-5.jpg",
      "rhone-back-nine-knit-polo-toasted-oat-04.jpg",
    ]);
    for (const keep of ["05", "08", "16", "29", "33"]) {
      expect(isUnverifiedImage(`${CDN}mully-fall-2026-${keep}.jpg?v=1`)).toBe(false);
    }
  });

  it("swaps each to the vendor shot for the same variant, or drops it", () => {
    expect(verifiedImageUrl(`${CDN}mully-fall-2026-36.jpg?v=1790962849`)).toContain("DGC-K-1.jpg");
    expect(verifiedImageUrl(`${CDN}mully-fall-2026-22.jpg?v=1790962847`)).toContain("RCP-TNO-1.jpg");
    expect(verifiedImageUrl(`${CDN}mully-fall-2026-41.jpg?v=1`)).toBeNull();
    expect(verifiedImageUrl(`${CDN}mully-fall-2026-23.jpg?v=1`)).toBe(`${CDN}mully-fall-2026-23.jpg?v=1`);
    expect(isUnverifiedImage(`${CDN}MULLY-FALL-2026-22.JPG`)).toBe(true);
  });

  it("dedupes the gallery and keeps the original alt on the swapped slot", () => {
    const list = verifiedImageList([
      { url: `${CDN}mully-fall-2026-36.jpg?v=1790962849`, altText: "Duck Head Classic Fit Gold School Chino, Khaki" },
      { url: `${CDN}DGC-K-1.jpg?v=1790961350`, altText: "detail view 1" },
      { url: `${CDN}DGC-K-2.jpg?v=1790961350`, altText: "detail view 2" },
    ]);
    expect(list.map((i) => i.url.split("/").pop())).toEqual(["DGC-K-1.jpg?v=1790961350", "DGC-K-2.jpg?v=1790961350"]);
    expect(list[0].altText).toBe("Duck Head Classic Fit Gold School Chino, Khaki");
    expect(verifiedImageList([{ url: `${CDN}mully-fall-2026-41.jpg` }])).toEqual([]);
  });

  const one = (slug: string, color: string, url: string) =>
    ({
      slug, name: slug, brand: "B", price: 1, reservePrice: 1, collection: "Polo", description: "",
      material: "", aboutBrand: "", whyWeLikeIt: "", sizing: "", variantId: "v",
      images: [url], imageDetails: [{ url, altText: `${slug}, ${color}` }],
      options: [{ name: "Color", values: [color] }],
      variants: [{ id: "v", title: color, price: 1, reservePrice: 1, availableForSale: true, image: url, selectedOptions: [{ name: "Color", value: color }] }],
    }) as unknown as ShopifyProduct;

  it("guide card photos for the chino and Commuter are vendor shots, cropped to cover", () => {
    const [chino, polo] = buildColorCards([
      verifiedProduct(one("duckhead-classic-fit-gold-school-chino-khaki", "Khaki", `${CDN}mully-fall-2026-36.jpg?v=1`)),
      verifiedProduct(one("rhone-commuter-polo", "True Navy Oxford", `${CDN}mully-fall-2026-22.jpg?v=1`)),
    ]).map(guideCardPhoto);
    expect(chino.cardImage).toContain("DGC-K-1.jpg");
    expect(polo.cardImage).toContain("RCP-TNO-1.jpg");
    expect(polo.cardImage).toContain("crop=region");
    expect(polo.cardImageFit).toBe("cover");
    expect(polo.imageDetails?.[0].altText).toBe("rhone-commuter-polo, True Navy Oxford");
  });

  it("the shop grid keeps full Shopify media (blocklist is guide-only)", () => {
    const towel = one("winston-golf-tour-towel", "White / Green Stripes", `${CDN}mully-fall-2026-41.jpg?v=1`);
    const [card] = buildColorCards([towel]);
    expect(card.cardImage).toContain("mully-fall-2026-41.jpg");
    expect(towel.images).toHaveLength(1);
    const guideTowel = verifiedProduct(towel);
    expect(guideTowel.images).toEqual([]);
    expect(guideTowel.variants[0].image).toBeUndefined();
  });

  it("the rain outfit has no towel slot and still asks for four pieces", () => {
    const rain = WEATHER_GUIDES.find((g) => g.slug === "golf-in-the-rain")!;
    const slots = rain.outfit.slots;
    expect(slots).toHaveLength(4);
    expect(slots.some((s) => s.productTypes.includes("Golf Towel"))).toBe(false);
    expect(slots[3].prefer).toEqual(["duckhead-long-drive-performance-five-pocket"]);
  });

  it("no course prefers the Bristol sweater", () => {
    for (const g of DRESS_CODE_GUIDES) {
      for (const s of g.outfit.slots) expect(s.prefer ?? []).not.toContain("quiet-golf-bristol-polo-sweater");
    }
  });
});
