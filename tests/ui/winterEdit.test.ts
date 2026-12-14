import { describe, expect, it } from "vitest";
import { getShopPhase, getShopPresentation } from "@/app/shop/seasonalTheme";
import { productJsonLd, validGtin, variantAvailability } from "@/lib/productJsonLd";
import { applyVariantSelection, getPdpInitialSelection, withoutSizeOptions } from "@/lib/productVariants";
import { isColdSeason, seasonAdjustment } from "@/lib/cartPicks";
import { selectShopEdit, SHOP_EDIT_LIMIT } from "@/lib/shopMerchandising";
import type { ShopifyProduct } from "@/lib/shopify";

// Noon Eastern on the given day, so UTC offsets never cross midnight.
const et = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d, 17));

describe("getShopPhase", () => {
  it.each([
    [et(2026, 11, 25), "fall"],
    [et(2026, 11, 26), "holiday"],
    [et(2026, 12, 25), "holiday"],
    [et(2026, 12, 26), "winter"],
    [et(2027, 1, 15), "winter"],
    [et(2027, 2, 28), "winter"],
    [et(2027, 3, 1), "spring"],
    [et(2027, 7, 4), "summer"],
    [et(2026, 9, 1), "fall"],
  ])("%s is %s", (date, phase) => {
    expect(getShopPhase(date, "")).toBe(phase);
  });

  it("uses Eastern time at the Nov 26 boundary", () => {
    // 03:00 UTC Nov 26 is still Nov 25 in New York.
    expect(getShopPhase(new Date(Date.UTC(2026, 10, 26, 3)), "")).toBe("fall");
    expect(getShopPhase(new Date(Date.UTC(2026, 10, 26, 6)), "")).toBe("holiday");
  });

  it("honors a valid override and ignores a bad one", () => {
    expect(getShopPhase(et(2026, 7, 1), "Winter")).toBe("winter");
    expect(getShopPhase(et(2026, 7, 1), "nonsense")).toBe("summer");
  });

  it("holiday presentation uses the real course hero, evergreen bar and frost heading", () => {
    const p = getShopPresentation(et(2026, 12, 1), "");
    expect(p.editName).toBe("holiday");
    // AI-styled winter-frost hero retired for a real Mully photo (#437, #461).
    expect(p.hero.desktop).toBe("/shop-redesign/lifestyle/loch-green-desktop.webp");
    expect(p.hero.desktop).not.toContain("winter-frost");
    expect(p.hero.hotspot).toBeNull();
    expect(p.barColor).toBe("#1F3A2E");
    expect(p.outfitHeading).toBe("Built for the frost delay.");
    expect(p.hero.alt).not.toMatch(/[\u2014\u2013]/);
  });
});

const sizeColorProduct = {
  options: [
    { name: "Color", values: ["Black", "Navy"] },
    { name: "Size", values: ["S", "M", "L"] },
  ],
  variants: [
    { id: "gid://shopify/ProductVariant/1", availableForSale: true, selectedOptions: [{ name: "Color", value: "Black" }, { name: "Size", value: "S" }] },
    { id: "gid://shopify/ProductVariant/2", availableForSale: true, selectedOptions: [{ name: "Color", value: "Black" }, { name: "Size", value: "M" }] },
    { id: "gid://shopify/ProductVariant/3", availableForSale: true, selectedOptions: [{ name: "Color", value: "Navy" }, { name: "Size", value: "L" }] },
  ],
} as unknown as Parameters<typeof getPdpInitialSelection>[0];

describe("PDP initial selection", () => {
  it("preselects color but never size by default", () => {
    const sel = getPdpInitialSelection(sizeColorProduct);
    expect(sel.Color).toBeTruthy();
    expect(sel.Size).toBeUndefined();
  });

  it("opens on a color that ships now when the first color is restocking", () => {
    const product = {
      ...sizeColorProduct,
      variants: [
        { id: "gid://shopify/ProductVariant/7", availableForSale: true, currentlyNotInStock: true, selectedOptions: [{ name: "Color", value: "Ember" }, { name: "Size", value: "M" }] },
        { id: "gid://shopify/ProductVariant/8", availableForSale: true, currentlyNotInStock: false, selectedOptions: [{ name: "Color", value: "Black" }, { name: "Size", value: "L" }] },
      ],
      options: [{ name: "Color", values: ["Ember", "Black"] }, { name: "Size", values: ["M", "L"] }],
    } as unknown as Parameters<typeof getPdpInitialSelection>[0];
    expect(getPdpInitialSelection(product)).toEqual({ Color: "Black" });
    expect(getPdpInitialSelection(product, { Color: "Ember" })).toEqual({ Color: "Ember" });
  });

  it("keeps a size the link explicitly named", () => {
    const sel = getPdpInitialSelection(sizeColorProduct, { Color: "Navy", Size: "L" });
    expect(sel).toMatchObject({ Color: "Navy", Size: "L" });
  });

  it("clears a picked size instead of swapping it when a color lacks that size", () => {
    expect(applyVariantSelection(sizeColorProduct, { Color: "Black", Size: "M" }, "Color", "Navy")).toEqual({ Color: "Navy" });
    expect(applyVariantSelection(sizeColorProduct, { Color: "Black" }, "Color", "Navy")).toEqual({ Color: "Navy" });
    expect(applyVariantSelection(sizeColorProduct, { Color: "Black", Size: "S" }, "Size", "M")).toEqual({ Color: "Black", Size: "M" });
  });

  it("withoutSizeOptions strips size, waist and inseam keys only", () => {
    expect(withoutSizeOptions({ Color: "Stone", Waist: "32", Inseam: "30", Size: "M" })).toEqual({ Color: "Stone" });
  });
});

describe("productJsonLd", () => {
  const product = {
    id: "gid://shopify/Product/10299612922048",
    slug: "rhone-voyage-down-vest",
    name: "Voyage Down Vest",
    brand: "Rhone",
    price: 198,
    description: "<p>Warm <b>down</b> vest.</p>",
    images: ["https://cdn.shopify.com/a.jpg"],
    collection: "Outerwear",
    variants: [
      { id: "gid://shopify/ProductVariant/11", price: 198, availableForSale: true, currentlyNotInStock: false, sku: "RH-VDV-BLK-M", barcode: "023794018631", selectedOptions: [{ name: "Color", value: "Black" }, { name: "Size", value: "M" }] },
      { id: "gid://shopify/ProductVariant/12", price: 198, availableForSale: true, currentlyNotInStock: true, sku: "RH-VDV-BLK-S", barcode: "023794018632", selectedOptions: [{ name: "Color", value: "Black" }, { name: "Size", value: "S" }] },
      { id: "gid://shopify/ProductVariant/13", price: 198, availableForSale: false, sku: null, barcode: null, selectedOptions: [{ name: "Color", value: "Black" }, { name: "Size", value: "XS" }] },
    ],
  } as unknown as ShopifyProduct;

  it("emits a ProductGroup with one Product per variant and no ratings", () => {
    const ld = productJsonLd(product) as any;
    expect(ld["@type"]).toBe("ProductGroup");
    expect(ld.productGroupID).toBe("10299612922048");
    expect(ld.variesBy).toEqual(["https://schema.org/color", "https://schema.org/size"]);
    expect(ld.description).toBe("Warm down vest.");
    expect(ld.hasVariant).toHaveLength(3);
    expect(ld.hasVariant[0]).toMatchObject({
      "@type": "Product",
      name: "Voyage Down Vest - Black / M",
      sku: "RH-VDV-BLK-M",
      gtin: "023794018631",
      color: "Black",
      size: "M",
      inProductGroupWithID: "10299612922048",
      offers: { price: "198.00", priceCurrency: "USD", url: "https://www.mymully.com/shop/rhone-voyage-down-vest?variant=11" },
    });
    expect(JSON.stringify(ld)).not.toMatch(/aggregateRating|review|shippingDetails/i);
  });

  it("matches feed availability: oversold sellable sizes are InStock, never PreOrder", () => {
    const ld = productJsonLd(product) as any;
    expect(ld.hasVariant.map((v: any) => v.offers.availability)).toEqual([
      "https://schema.org/InStock",
      "https://schema.org/InStock",
      "https://schema.org/OutOfStock",
    ]);
    expect(variantAvailability({ availableForSale: true })).toBe("https://schema.org/InStock");
  });

  it("drops invalid barcodes and never uses the variant ID as sku", () => {
    const ld = productJsonLd(product) as any;
    expect(ld.hasVariant[1].gtin).toBeUndefined();
    expect(ld.hasVariant[2].sku).toBeUndefined();
    expect(ld.hasVariant[2].gtin).toBeUndefined();
  });

  it("validGtin accepts GS1-valid 8/12/13/14 digit codes only", () => {
    expect(validGtin("023794018631")).toBe("023794018631");
    expect(validGtin("843426179789")).toBe("843426179789");
    expect(validGtin("4006381333931")).toBe("4006381333931");
    expect(validGtin("96385074")).toBe("96385074");
    expect(validGtin("023794018632")).toBeUndefined();
    expect(validGtin("000000000000")).toBeUndefined();
    expect(validGtin("D91005-034")).toBeUndefined();
    expect(validGtin("")).toBeUndefined();
  });

  it("adds the 30-day return policy from the shared return rules, except final sale", () => {
    const ld = productJsonLd(product) as any;
    expect(ld.hasVariant[0].offers.hasMerchantReturnPolicy).toMatchObject({
      merchantReturnDays: 30,
      applicableCountry: "US",
      returnMethod: "https://schema.org/ReturnByMail",
    });
    const fs = productJsonLd({ ...product, tags: ["Final Sale"] } as ShopifyProduct) as any;
    expect(fs.hasVariant[0].offers.hasMerchantReturnPolicy).toBeUndefined();
  });

  it("keeps single-variant products as a plain Product", () => {
    const single = { ...product, variants: [{ ...product.variants[0], selectedOptions: [{ name: "Title", value: "Default Title" }] }] } as ShopifyProduct;
    const ld = productJsonLd(single) as any;
    expect(ld["@type"]).toBe("Product");
    expect(ld).toMatchObject({ sku: "RH-VDV-BLK-M", gtin: "023794018631" });
    expect(ld.offers).toHaveLength(1);
  });
});

describe("winter cart picks", () => {
  it("cold season is Nov through Feb", () => {
    expect(isColdSeason(et(2026, 11, 26))).toBe(true);
    expect(isColdSeason(et(2027, 2, 10))).toBe(true);
    expect(isColdSeason(et(2027, 3, 10))).toBe(false);
  });

  it("sinks short sleeves and lifts outerwear only when cold", () => {
    expect(seasonAdjustment({ name: "Remy Polo", category: "tops" } as never, true)).toBe(-8);
    expect(seasonAdjustment({ name: "Pima Long Sleeve Polo", category: "tops" } as never, true)).toBe(0);
    expect(seasonAdjustment({ name: "Voyage Down Vest", category: "outerwear" } as never, true)).toBe(2);
    expect(seasonAdjustment({ name: "Remy Polo", category: "tops" } as never, false)).toBe(0);
  });
});

describe("shop edit rail", () => {
  it("is capped at 12", () => {
    expect(SHOP_EDIT_LIMIT).toBe(12);
  });

  it("leads with pieces that ship now and keeps merchant order within a band", () => {
    const mk = (slug: string, variants: { availableForSale: boolean; currentlyNotInStock?: boolean }[]) =>
      ({ slug, variants }) as unknown as ShopifyProduct;
    const list = [
      mk("sold-out", [{ availableForSale: false }]),
      mk("preorder", [{ availableForSale: true, currentlyNotInStock: true }]),
      mk("ships-a", [{ availableForSale: true, currentlyNotInStock: false }]),
      mk("ships-b", [{ availableForSale: true, currentlyNotInStock: true }, { availableForSale: true }]),
    ];
    expect(selectShopEdit(list, 12).map((p) => p.slug)).toEqual(["ships-a", "ships-b", "preorder", "sold-out"]);
    expect(selectShopEdit(list, 2)).toHaveLength(2);
  });
});
