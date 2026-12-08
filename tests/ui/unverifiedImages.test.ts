import { describe, expect, it } from "vitest";
import {
  UNVERIFIED_IMAGE_FILES,
  isUnverifiedImage,
  verifiedImageList,
  verifiedImageUrl,
} from "../../src/lib/unverifiedImages";
import { buildColorCards } from "../../src/lib/shopColorCards";
import { WEATHER_GUIDES } from "../../src/lib/wearGuideWeather";
import type { ShopifyProduct } from "../../src/lib/shopify";

const CDN = "https://cdn.shopify.com/s/files/1/0561/0530/4256/files/";

describe("unverified Shopify Files images", () => {
  it("lists the three files the CMO pulled", () => {
    expect([...UNVERIFIED_IMAGE_FILES].sort()).toEqual([
      "mully-fall-2026-22.jpg",
      "mully-fall-2026-36.jpg",
      "mully-fall-2026-41.jpg",
    ]);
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

  it("card photos for the chino and Commuter are vendor shots, cropped to cover", () => {
    const one = (slug: string, color: string, url: string) =>
      ({
        slug, name: slug, brand: "B", price: 1, reservePrice: 1, collection: "Polo", description: "",
        material: "", aboutBrand: "", whyWeLikeIt: "", sizing: "", variantId: "v",
        images: [url], imageDetails: [{ url, altText: `${slug}, ${color}` }],
        options: [{ name: "Color", values: [color] }],
        variants: [{ id: "v", title: color, price: 1, reservePrice: 1, availableForSale: true, image: url, selectedOptions: [{ name: "Color", value: color }] }],
      }) as unknown as ShopifyProduct;
    const [chino, polo] = buildColorCards([
      one("duckhead-classic-fit-gold-school-chino-khaki", "Khaki", `${CDN}DGC-K-1.jpg?v=1790961350`),
      one("rhone-commuter-polo", "True Navy Oxford", `${CDN}RCP-TNO-1.jpg?v=1790961292`),
    ]);
    expect(chino.cardImage).toContain("DGC-K-1.jpg");
    expect(polo.cardImage).toContain("RCP-TNO-1.jpg");
    expect(polo.cardImage).toContain("crop=region");
    expect(polo.cardImageFit).toBe("cover");
  });

  it("the rain outfit has no towel slot and still asks for four pieces", () => {
    const rain = WEATHER_GUIDES.find((g) => g.slug === "golf-in-the-rain")!;
    const slots = rain.outfit.slots;
    expect(slots).toHaveLength(4);
    expect(slots.some((s) => s.productTypes.includes("Golf Towel"))).toBe(false);
    expect(slots[3].prefer).toEqual(["technically-golf-nio-half-zip"]);
  });
});
