import { describe, expect, it } from "vitest";
import { existsSync } from "fs";
import { join } from "path";
import { absoluteImageUrl, applyVariantPhotoOverrides, VARIANT_PHOTO_OVERRIDES } from "../../src/lib/variantPhotoOverrides";
import { buildShopDisplayProducts, orderProductImagesBySelection } from "../../src/lib/shopDisplay";
import { shopProductPhoto } from "../../src/lib/shopProductPhotos";
import { WEATHER_GUIDES } from "../../src/lib/wearGuideWeather";
import type { ShopifyProduct } from "../../src/lib/shopify";

const CDN = "https://cdn.shopify.com/s/files/1/0561/0530/4256/files/";
const GREEN = "/images/products/winston-tour-towel-white-green-folded.jpg";
const colors = [
  ["50380713099456", "White / Red Stripes", "39", true],
  ["50380713132224", "White / Blue Stripes", "40", true],
  ["50380713164992", "White / Green Stripes", "41", false],
] as const;

const towel = {
  slug: "winston-golf-tour-towel", name: "Winston Golf Tour Towel", brand: "Winston", price: 19.99, reservePrice: 17,
  collection: "Golf Towel", description: "", material: "", aboutBrand: "", whyWeLikeIt: "", sizing: "",
  variantId: "gid://shopify/ProductVariant/50380713099456",
  images: colors.map(([, , n]) => `${CDN}mully-fall-2026-${n}.jpg?v=1`),
  imageDetails: colors.map(([, c, n]) => ({ url: `${CDN}mully-fall-2026-${n}.jpg?v=1`, altText: `Winston Golf Tour Towel, ${c}` })),
  options: [{ name: "Color", values: colors.map(([, c]) => c) }],
  variants: colors.map(([id, c, n, oos]) => ({
    id: `gid://shopify/ProductVariant/${id}`, title: c, price: 19.99, reservePrice: 17, availableForSale: true,
    currentlyNotInStock: oos, image: `${CDN}mully-fall-2026-${n}.jpg?v=1`, imageAltText: `Winston Golf Tour Towel, ${c}`,
    selectedOptions: [{ name: "Color", value: c }],
  })),
} as unknown as ShopifyProduct;

describe("Winston Tour Towel green variant photo", () => {
  const p = applyVariantPhotoOverrides(towel);

  it("ships the verified file in the repo", () => {
    expect(VARIANT_PHOTO_OVERRIDES[0].url).toBe(GREEN);
    expect(existsSync(join(__dirname, "../../public", GREEN))).toBe(true);
  });

  it("leads the gallery and keeps every existing Shopify image", () => {
    expect(p.images).toEqual([GREEN, ...towel.images]);
    expect(p.imageDetails?.[0]).toEqual({ url: GREEN, altText: "Winston Golf Tour Towel, White / Green Stripes" });
    expect(p.variants.find((v) => v.id.endsWith("50380713164992"))?.image).toBe(GREEN);
    expect(p.variants.find((v) => v.id.endsWith("50380713099456"))?.image).toContain("mully-fall-2026-39");
  });

  it("shop cards show the green photo; each color keeps its own photo", () => {
    expect(shopProductPhoto(p)).toBe(GREEN);
    const display = buildShopDisplayProducts([p as never]);
    expect(display.find((d) => d.cardColor === "White / Green Stripes")?.cardImage).toBe(GREEN);
    expect(display.find((d) => d.cardColor === "White / Red Stripes")?.cardImage).toContain("mully-fall-2026-39");
  });

  it("the PDP shows the green photo first when Green is selected", () => {
    expect(orderProductImagesBySelection(p as never, { Color: "White / Green Stripes" })[0]).toBe(GREEN);
    expect(orderProductImagesBySelection(p as never, { Color: "White / Red Stripes" })[0]).toContain("mully-fall-2026-39");
  });

  it("other products are untouched and feeds get an absolute URL", () => {
    const other = { ...towel, slug: "something-else" } as ShopifyProduct;
    expect(applyVariantPhotoOverrides(other)).toBe(other);
    expect(absoluteImageUrl(GREEN)).toBe(`https://www.mymully.com${GREEN}`);
    expect(absoluteImageUrl(`${CDN}x.jpg`)).toBe(`${CDN}x.jpg`);
  });

  it("the rain guide still has no towel slot", () => {
    const rain = WEATHER_GUIDES.find((g) => g.slug === "golf-in-the-rain")!;
    expect(rain.outfit.slots.some((s) => s.productTypes.includes("Golf Towel"))).toBe(false);
  });
});
