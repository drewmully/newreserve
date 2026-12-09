import { describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import type { ShopifyProduct } from "@/lib/shopify";
import {
  exclusionReason,
  feedTitle,
  googleCategory,
  isBlockedImage,
  isPreparedCard,
  isPromoImage,
  itemsToRss,
  productToItems,
} from "@/lib/pinterestFeed";

function product(overrides: Partial<ShopifyProduct> = {}): ShopifyProduct {
  return {
    id: "gid://shopify/Product/111",
    slug: "rhone-fairway-polo",
    name: "Rhone Fairway Polo",
    brand: "Rhone",
    collection: "Polo",
    price: 98,
    reservePrice: 83.3,
    images: ["https://cdn.shopify.com/navy-01.jpg", "https://cdn.shopify.com/navy-02.jpg", "https://cdn.shopify.com/iron-01.jpg"],
    imageDetails: [
      { url: "https://cdn.shopify.com/navy-01.jpg", altText: "Rhone Fairway Polo, Navy" },
      { url: "https://cdn.shopify.com/navy-02.jpg", altText: "Rhone Fairway Polo, Navy" },
      { url: "https://cdn.shopify.com/iron-01.jpg", altText: "Rhone Fairway Polo, Iron" },
    ],
    taxonomyCategory: { id: "gid://shopify/TaxonomyCategory/aa-1-13-6", name: "Polos" },
    description: "<p>Three-button placket &amp; <b>stretch</b> \u2014 all day.Made in Portugal.</p>",
    material: "",
    aboutBrand: "",
    whyWeLikeIt: "",
    sizing: "",
    options: [],
    tags: ["shop"],
    variantId: "gid://shopify/ProductVariant/1",
    variants: [
      { id: "gid://shopify/ProductVariant/1", title: "Navy / M", price: 98, reservePrice: 83.3, availableForSale: true, currentlyNotInStock: false, sku: "RH-1", barcode: "023794018631", image: "https://cdn.shopify.com/navy-01.jpg", selectedOptions: [{ name: "Color", value: "Navy" }, { name: "Size", value: "M" }] },
      { id: "gid://shopify/ProductVariant/2", title: "Navy / L", price: 98, reservePrice: 83.3, availableForSale: true, currentlyNotInStock: true, sku: "RH-2", barcode: "023794018632", image: "https://cdn.shopify.com/navy-01.jpg", selectedOptions: [{ name: "Color", value: "Navy" }, { name: "Size", value: "L" }] },
      { id: "gid://shopify/ProductVariant/3", title: "Iron / M", price: 98, reservePrice: 83.3, availableForSale: false, image: "https://cdn.shopify.com/iron-01.jpg", selectedOptions: [{ name: "Color", value: "Iron" }, { name: "Size", value: "M" }] },
    ],
    ...overrides,
  } as ShopifyProduct;
}

type Parser = { DOMParser: new () => { parseFromString(xml: string, type: string): Document } };
const parse = (xml: string) => new (new JSDOM("").window as unknown as Parser).DOMParser().parseFromString(xml, "application/xml");
const G = "http://base.google.com/ns/1.0";

describe("pinterest feed items", () => {
  it("emits one item per available-for-sale variant with Google-format ids", () => {
    const items = productToItems(product());
    expect(items.map((i) => i.id)).toEqual(["shopify_US_111_1", "shopify_US_111_2"]);
    expect(items[0]).toMatchObject({
      item_group_id: "111",
      link: "https://www.mymully.com/shop/rhone-fairway-polo?variant=1",
      image_link: "https://cdn.shopify.com/navy-01.jpg",
      additional_image_link: ["https://cdn.shopify.com/navy-02.jpg"],
      price: "98.00 USD",
      availability: "in stock",
      brand: "Rhone",
      gtin: "023794018631",
      google_product_category: "Apparel & Accessories > Clothing > Shirts & Tops",
      condition: "new",
      gender: "male",
      age_group: "adult",
      size: "M",
      color: "Navy",
      description: "Three-button placket & stretch - all day. Made in Portugal.",
    });
    expect(items[1].gtin).toBeUndefined();
  });

  it("builds a title with no em dashes", () => {
    expect(feedTitle(product())).toBe("Rhone Fairway Polo - Men's Golf Polo");
    expect(feedTitle(product({ id: "gid://shopify/Product/10299612922048" }))).toBe(
      "Rhone Voyage Down Vest - Men's 700 Fill Down Golf Vest",
    );
    expect(feedTitle(product({ name: "Fairway Polo \u2014 Navy" }))).not.toMatch(/\u2014|\u2013/);
  });

  it("combines waist and inseam into one size", () => {
    const pants = product({
      variants: [{ id: "gid://shopify/ProductVariant/9", title: "Khaki / 32 / 30", price: 118, reservePrice: 100, availableForSale: true, selectedOptions: [{ name: "Color", value: "Khaki" }, { name: "Size", value: "32" }, { name: "Inseam", value: "30" }] }],
    });
    expect(productToItems(pants)[0].size).toBe("32x30");
  });

  it("maps Shopify taxonomy to Google categories by longest prefix", () => {
    expect(googleCategory("gid://shopify/TaxonomyCategory/aa-1-10-6")).toBe("Apparel & Accessories > Clothing > Outerwear > Vests");
    expect(googleCategory("gid://shopify/TaxonomyCategory/sg-4-7-3-9")).toBe("Sporting Goods > Outdoor Recreation > Golf > Golf Bag Accessories");
    expect(googleCategory("gid://shopify/TaxonomyCategory/zz-9")).toBeUndefined();
  });
});

describe("pinterest feed exclusions", () => {
  it.each([
    ["reserve-gift-season", "Reserve Gift Season", "subscription"],
    ["gift-a-season-classic", "Gift a Season", "gift a season"],
    ["mully-gift-card", "Mully Gift Card", "gift card"],
    ["mystery-bundle-closeout", "Mystery Bundle - Closeout", "mystery bundle"],
    ["swing-box", "Swing Box", "bundle or swing box"],
    ["fall-polo-bundle", "Fall Polo Bundle", "bundle or swing box"],
  ])("excludes %s", (slug, name, reason) => {
    const p = product({ slug, name });
    expect(exclusionReason(p)).toBe(reason);
    expect(productToItems(p)).toEqual([]);
  });

  it("excludes products with nothing available for sale", () => {
    const p = product({ variants: product().variants.map((v) => ({ ...v, availableForSale: false })) });
    expect(exclusionReason(p)).toBe("no in-stock variants");
  });

  it("excludes products whose main image is a promo graphic", () => {
    const p = product({ imageDetails: [{ url: "https://cdn.shopify.com/holiday-promo-banner.jpg", altText: null }] });
    expect(exclusionReason(p)).toBe("main image is a promo graphic");
    expect(isPromoImage("https://cdn.shopify.com/mully-fall-2026-24.jpg?v=1", "Rhone Rise 1/4 Zip, True Navy")).toBe(false);
  });
});

describe("pinterest feed images", () => {
  const CARD = "https://cdn.shopify.com/s/files/1/0561/0530/4256/files/mully-fall-2026-36.jpg?v=1790962849";
  const withCard = (overrides: Partial<ShopifyProduct> = {}) =>
    product({
      images: [CARD, "https://cdn.shopify.com/navy-01.jpg", "https://cdn.shopify.com/navy-02.jpg", "https://cdn.shopify.com/iron-01.jpg"],
      imageDetails: [
        { url: CARD, altText: "Rhone Fairway Polo, Navy" },
        { url: "https://cdn.shopify.com/navy-01.jpg", altText: "Rhone Fairway Polo, Navy" },
        { url: "https://cdn.shopify.com/navy-02.jpg", altText: "Rhone Fairway Polo, Navy, detail view 1" },
        { url: "https://cdn.shopify.com/iron-01.jpg", altText: "Rhone Fairway Polo, Iron, folded" },
      ],
      variants: product().variants.map((v) => ({ ...v, availableForSale: true, image: CARD })),
      ...overrides,
    });

  it("recognizes prepared card photos by file name", () => {
    for (const n of ["36", "41", "22"]) expect(isPreparedCard(`https://cdn.shopify.com/files/mully-fall-2026-${n}.jpg?v=1`)).toBe(true);
    expect(isPreparedCard("https://cdn.shopify.com/files/rhone-voyage-down-vest-ember-brown-01.jpg")).toBe(false);
  });

  it("never sends a prepared card and falls back to the color's own product photo", () => {
    const items = productToItems(withCard());
    const xml = itemsToRss(items);
    expect(xml).not.toMatch(/mully-fall-2026-/);
    expect(items.find((i) => i.color === "Navy")!.image_link).toBe("https://cdn.shopify.com/navy-01.jpg");
    expect(items.find((i) => i.color === "Iron")!.image_link).toBe("https://cdn.shopify.com/iron-01.jpg");
  });

  it("skips CMO-blocked image files and drops variants left with no photo", () => {
    expect(isBlockedImage("https://cdn.shopify.com/s/files/1/x/files/OLS-O-1.jpg?v=1790961369")).toBe(true);
    expect(isBlockedImage("https://cdn.shopify.com/s/files/1/x/files/OLS-O-2.jpg?v=1")).toBe(false);
    const p = withCard({
      imageDetails: [
        { url: "https://cdn.shopify.com/files/RCP-TNO-2.jpg?v=1", altText: "Rhone Fairway Polo, Navy" },
        { url: "https://cdn.shopify.com/files/RCP-TNO-6.jpg?v=1", altText: "Rhone Fairway Polo, Navy, detail view 1" },
        { url: "https://cdn.shopify.com/files/OLS-O-1.jpg?v=1", altText: "Rhone Fairway Polo, Iron" },
      ],
    });
    const items = productToItems(p);
    expect(items.map((i) => i.color)).toEqual(["Navy", "Navy"]);
    expect(itemsToRss(items)).not.toMatch(/RCP-TNO-2|OLS-O-1/);
    expect(items[0].image_link).toBe("https://cdn.shopify.com/files/RCP-TNO-6.jpg?v=1");
  });

  it("drops a variant when its color has no product photo", () => {
    const p = withCard({
      imageDetails: [
        { url: CARD, altText: "Rhone Fairway Polo, Iron" },
        { url: "https://cdn.shopify.com/navy-01.jpg", altText: "Rhone Fairway Polo, Navy" },
      ],
    });
    expect(productToItems(p).map((i) => i.color)).toEqual(["Navy", "Navy"]);
  });

  it("excludes a product that only has prepared card photos", () => {
    const p = withCard({ images: [CARD], imageDetails: [{ url: CARD, altText: "Rhone Fairway Polo, Navy" }] });
    expect(exclusionReason(p)).toBe("only prepared card or promo images, no product photo");
    expect(productToItems(p)).toEqual([]);
  });
});

describe("pinterest feed image URLs", () => {
  it("makes every image_link and additional_image_link absolute https", () => {
    const p = product({
      images: ["/images/products/towel-green.jpg", "https://cdn.shopify.com/navy-01.jpg"],
      imageDetails: [
        { url: "/images/products/towel-green.jpg", altText: "Rhone Fairway Polo, Navy" },
        { url: "/images/products/towel-green-2.jpg", altText: "Rhone Fairway Polo, Navy, detail view 1" },
        { url: "https://cdn.shopify.com/iron-01.jpg", altText: "Rhone Fairway Polo, Iron" },
      ],
      variants: product().variants.map((v) => ({ ...v, availableForSale: true, image: v.id.endsWith("/3") ? "https://cdn.shopify.com/iron-01.jpg" : "/images/products/towel-green.jpg" })),
    });
    const items = productToItems(p);
    expect(items).toHaveLength(3);
    expect(items[0].image_link).toBe("https://www.mymully.com/images/products/towel-green.jpg");
    const doc = parse(itemsToRss(items));
    const urls = [
      ...Array.from(doc.getElementsByTagNameNS(G, "image_link")),
      ...Array.from(doc.getElementsByTagNameNS(G, "additional_image_link")),
    ].map((n) => (n as Element).textContent ?? "");
    expect(urls.length).toBeGreaterThan(3);
    for (const u of urls) expect(u).toMatch(/^https:\/\//);
  });
});

describe("pinterest feed XML", () => {
  it("is well-formed RSS 2.0 with the g namespace and escapes text", () => {
    const xml = itemsToRss(productToItems(product({ name: "Rhone <Fairway> & Co Polo" })));
    const doc = parse(xml);
    expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
    expect(doc.documentElement.getAttribute("version")).toBe("2.0");
    const items = doc.getElementsByTagName("item");
    expect(items).toHaveLength(2);
    expect(items[0].getElementsByTagNameNS(G, "id")[0].textContent).toBe("shopify_US_111_1");
    expect(items[0].getElementsByTagNameNS(G, "price")[0].textContent).toBe("98.00 USD");
    expect(items[1].getElementsByTagNameNS(G, "gtin")).toHaveLength(0);
  });
});

vi.mock("@/lib/shopify", async (orig) => ({
  ...(await orig<typeof import("@/lib/shopify")>()),
  getCollectionProducts: vi.fn(async (handle: string) =>
    handle === "shop-all"
      ? [product(), product({ slug: "mystery-bundle-closeout", name: "Mystery Bundle", id: "gid://shopify/Product/222" })]
      : [],
  ),
}));

describe("GET /feeds/pinterest.xml", () => {
  it("serves application/xml with only retail in-stock items", async () => {
    const { GET } = await import("@/app/feeds/pinterest.xml/route");
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toMatch(/^application\/xml/);
    const doc = parse(await res.text());
    expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
    const ids = Array.from(doc.getElementsByTagNameNS(G, "id")).map((n) => (n as Element).textContent);
    expect(ids).toEqual(["shopify_US_111_1", "shopify_US_111_2"]);
  });
});
