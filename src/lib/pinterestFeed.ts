/**
 * Pinterest catalog feed (RSS 2.0 with the Google Shopping `g:` namespace,
 * which Pinterest accepts for catalog data sources).
 * https://help.pinterest.com/en/business/article/data-source-ingestion
 *
 * One <item> per in-stock retail variant. The product set is what /shop
 * renders (shop-all plus the category collections), so unlisted, Reserve and
 * private-release inventory never appears. Non-retail products are excluded
 * again here by handle, type and tag as a second guard.
 *
 * Prices, stock, images and copy all come from the live Storefront API. The
 * only static data is the feed title copy below (from the Google supplemental
 * feed) and the Shopify-to-Google taxonomy map.
 */

import type { ShopifyProduct, ShopifyProductVariant } from "@/lib/shopify";
import { validGtin, variantAvailability } from "@/lib/productJsonLd";
import { absoluteImageUrl } from "@/lib/variantPhotoOverrides";

export const PINTEREST_SITE_URL = "https://www.mymully.com";

/**
 * Feed titles already used in the Google supplemental feed, keyed by numeric
 * Shopify product ID. Other products get brand + product + type + gender.
 */
export const FEED_TITLES: Record<string, string> = {
  "10244804149440": "Olydoe Merino Ponte Vest - Men's Merino Wool Golf Vest",
  "8745713598656": "Duck Head Gold School Chino Pants - Men's Classic Fit Golf Chino",
  "10244806443200": "Winston Golf Tour Towel - Striped Terrycloth Golf Towel 22 x 44",
  "10244803985600": "Olydoe Pima Cotton Long Sleeve Polo - Men's Golf Polo",
  "8745717137600": "Duck Head Fremont Sport Performance Quilted Vest - Men's Golf Vest",
  "10244806213824": "Rhone Rise 1/4 Zip - Men's Performance Golf Pullover",
  "8745719365824": "Quiet Golf Remy Active Pique Polo - Men's Striped Golf Polo",
  "10244804116672": "Olydoe Merino Ponte Quarter Zip - Men's Merino Wool Golf Pullover",
  "8745715138752": "Technically Golf Nio Half Zip - Men's Performance Golf Pullover",
  "8543075270848": "Penfold Heritage Shag Bag - Waxed Canvas Golf Practice Ball Bag",
  "10244806377664": "Duck Head Long Drive Performance Five-Pocket Pants - Men's Golf Pants",
  "10244836262080": "Quiet Golf Bristol Polo Sweater - Men's Cotton Fleece Golf Sweater",
  "10250548052160": "Jolly Golf The Purist Golf Bag Organizer Pouch - Navy",
  "10244803887296": "Olydoe Oxford Piqué Polo - Men's Pima Cotton Golf Polo",
  "10250547658944": "Stitch Golf Birdie Bag - Golf Backpack with Cooler Insert, Midnight",
  "10299612922048": "Rhone Voyage Down Vest - Men's 700 Fill Down Golf Vest",
  "10244806475968": "Leon Weekender Duffel - Full-Grain Leather Travel Bag, Honey",
  "10244806181056": "Rhone Long Game Jacket - Men's UPF 50+ Stretch Golf Jacket",
};

/**
 * Shopify Standard Product Taxonomy prefix to Google product category path
 * (google.com/basepages/producttype/taxonomy-with-ids.en-US.txt). Longest
 * prefix wins; unmapped categories send no google_product_category.
 */
const GOOGLE_CATEGORY: Array<[string, string]> = [
  ["aa-1-1-8-2", "Apparel & Accessories > Clothing > Outerwear > Coats & Jackets"],
  ["aa-1-1", "Apparel & Accessories > Clothing > Activewear"],
  ["aa-1-10-2", "Apparel & Accessories > Clothing > Outerwear > Coats & Jackets"],
  ["aa-1-10-6", "Apparel & Accessories > Clothing > Outerwear > Vests"],
  ["aa-1-10", "Apparel & Accessories > Clothing > Outerwear"],
  ["aa-1-12", "Apparel & Accessories > Clothing > Pants"],
  ["aa-1-13", "Apparel & Accessories > Clothing > Shirts & Tops"],
  ["aa-1", "Apparel & Accessories > Clothing"],
  ["aa-2-6", "Apparel & Accessories > Clothing Accessories > Belts"],
  ["aa-2-17", "Apparel & Accessories > Clothing Accessories > Hats"],
  ["lb-1", "Luggage & Bags > Backpacks"],
  ["lb-6", "Luggage & Bags > Duffel Bags"],
  ["sg-4-7-3", "Sporting Goods > Outdoor Recreation > Golf > Golf Bag Accessories"],
  ["sg-4-7-13", "Sporting Goods > Outdoor Recreation > Golf > Golf Towels"],
  ["sg-4-7", "Sporting Goods > Outdoor Recreation > Golf"],
];

export function googleCategory(taxonomyId?: string | null): string | undefined {
  const id = (taxonomyId ?? "").split("/").pop() ?? "";
  if (!id) return undefined;
  const hit = GOOGLE_CATEGORY.filter(([p]) => id === p || id.startsWith(`${p}-`)).sort(
    (a, b) => b[0].length - a[0].length,
  )[0];
  return hit?.[1];
}

/** Why a product is left out of the feed, or null when it is included. */
export function exclusionReason(product: ShopifyProduct): string | null {
  const handle = product.slug.toLowerCase();
  const type = (product.collection ?? "").toLowerCase();
  const tags = (product.tags ?? []).map((t) => t.toLowerCase());
  if (handle.startsWith("reserve-") || tags.includes("subscription") || /subscription/.test(type))
    return "subscription";
  if (/gift-a-season|gift-season/.test(handle) || /gift a season/i.test(product.name)) return "gift a season";
  if (/gift-?card/.test(handle) || /gift card/.test(type) || tags.includes("gift-card")) return "gift card";
  if (/mystery-bundle/.test(handle)) return "mystery bundle";
  if (/bundle|swing-?box/.test(handle) || /bundle|swing box/.test(type) || tags.some((t) => /^(bundle|swing-?box)$/.test(t)))
    return "bundle or swing box";
  const main = product.imageDetails?.[0] ?? (product.images[0] ? { url: product.images[0], altText: null } : null);
  if (!main) return "no product image";
  if (isPromoImage(main.url, main.altText)) return "main image is a promo graphic";
  const photos = productPhotos(product);
  if (photos.length === 0) return "only prepared card or promo images, no product photo";
  const sellable = product.variants.filter((v) => v.price > 0 && variantAvailability(v) === "https://schema.org/InStock");
  if (sellable.length === 0) return "no in-stock variants";
  if (!sellable.some((v) => variantImage(product, v, photos))) return "no product photo for any in-stock color";
  return null;
}

/**
 * Prepared card photos (mully-fall-2026-NN.jpg) are styled shop-card images,
 * not brand product media, and some are unverified, so the feed never sends
 * them. Only the product's own photos are used.
 */
export function isPreparedCard(url: string): boolean {
  const file = (url.split("/").pop() ?? "").split("?")[0];
  return /^mully-(fall|winter|spring|summer|holiday)-\d{4}-\d+\.(jpe?g|png|webp)$/i.test(file);
}

/**
 * Image files the CMO has not cleared for Pinterest (file name without
 * extension). Variants with no other photo are left out of the feed.
 */
export const BLOCKED_IMAGE_FILES = new Set([
  "mully-fall-2026-36",
  "mully-fall-2026-41",
  "mully-fall-2026-22",
  "OLS-O-1",
  "OQZ-HG-1",
  "DLD-S-3",
  "DLD-S-4",
  "DLD-UG-1",
  "qg-bristol-navy-01",
  "RCP-TNO-2",
  "RCP-TNO-3",
  "RCP-TNO-4",
  "RCP-TNO-5",
  "rhone-back-nine-knit-polo-toasted-oat-04",
]);

export function isBlockedImage(url: string): boolean {
  const file = (url.split("/").pop() ?? "").split("?")[0].replace(/\.[a-z0-9]+$/i, "");
  return BLOCKED_IMAGE_FILES.has(file);
}

type Photo = { url: string; altText?: string | null };

/** Product media usable in the feed: no prepared cards, no promo graphics. */
export function productPhotos(product: ShopifyProduct): Photo[] {
  const details: Photo[] = product.imageDetails ?? product.images.map((url) => ({ url, altText: null }));
  return details.filter((d) => !isPreparedCard(d.url) && !isBlockedImage(d.url) && !isPromoImage(d.url, d.altText));
}

const colorOf = (v: ShopifyProductVariant) =>
  v.selectedOptions.find((o) => /colou?r/i.test(o.name))?.value;

function showsColor(photo: Photo, color: string): boolean {
  // Alt text is "<Product>, <Color>" with optional ", detail view 1" etc.
  const alt = (photo.altText ?? "").toLowerCase().trim();
  const c = color.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|, | in )${c}(,|$)`).test(alt);
}

/**
 * The photo for one variant: its own Shopify variant image when that is a
 * product photo, otherwise a product photo whose alt text names the
 * variant's color. Single-color products may use any product photo. Returns
 * undefined rather than showing another colorway.
 */
export function variantImage(product: ShopifyProduct, v: ShopifyProductVariant, photos = productPhotos(product)): string | undefined {
  if (v.image && photos.some((p) => p.url === v.image)) return v.image;
  const colors = new Set(product.variants.map((x) => colorOf(x) ?? ""));
  const color = colorOf(v);
  if (colors.size <= 1) return photos[0]?.url;
  return color ? photos.find((p) => showsColor(p, color))?.url : undefined;
}

/** Filename or alt text that marks a graphic rather than a product photo. */
export function isPromoImage(url: string, alt?: string | null): boolean {
  const file = (url.split("/").pop() ?? "").split("?")[0];
  return /(^|[^a-z])(promo|banner|graphic|overlay|sale|gift-?card)([^a-z]|$)/i.test(`${file} ${alt ?? ""}`);
}

const numericId = (gid: string) => gid.split("/").pop() ?? gid;

function plain(text: string | undefined, max: number): string {
  return (text ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/[\u2014\u2013]/g, "-")
    // Storefront descriptions join paragraphs with no space ("easily.Bonded").
    .replace(/([a-z][.!?])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function option(v: ShopifyProductVariant, name: RegExp): string | undefined {
  const value = v.selectedOptions.find((o) => name.test(o.name))?.value;
  return value && value !== "Default Title" ? value : undefined;
}

function size(v: ShopifyProductVariant): string | undefined {
  // Pants use Size (or Waist) for the waist plus a separate Inseam option.
  const waist = option(v, /^(size|waist)$/i);
  const inseam = option(v, /^(inseam|length)$/i);
  if (waist && inseam) return `${waist}x${inseam}`;
  return waist ?? inseam;
}

function gender(product: ShopifyProduct): "male" | "female" | "unisex" {
  const text = `${product.name} ${(product.tags ?? []).join(" ")}`;
  if (/\bwomen'?s?\b|\bladies\b/i.test(text)) return "female";
  const tax = numericId(product.taxonomyCategory?.id ?? "");
  // Mully's clothing is men's golf apparel; gear and accessories are unisex.
  return tax.startsWith("aa-1") ? "male" : "unisex";
}

export function feedTitle(product: ShopifyProduct): string {
  const fixed = FEED_TITLES[numericId(product.id ?? "")];
  if (fixed) return plain(fixed, 150);
  const name = product.name.toLowerCase().startsWith(product.brand.toLowerCase())
    ? product.name
    : `${product.brand} ${product.name}`;
  const g = gender(product);
  const who = g === "male" ? "Men's " : g === "female" ? "Women's " : "";
  const type = product.collection && product.collection !== "Accessories" ? product.collection : "";
  const suffix = `${who}Golf ${type}`.trim();
  return plain(type || who ? `${name} - ${suffix}` : name, 150);
}

export interface PinterestItem {
  id: string;
  item_group_id: string;
  title: string;
  description: string;
  link: string;
  image_link: string;
  additional_image_link: string[];
  price: string;
  availability: "in stock";
  brand: string;
  gtin?: string;
  google_product_category?: string;
  condition: "new";
  gender: string;
  age_group: "adult";
  size?: string;
  color?: string;
}

export function productToItems(product: ShopifyProduct): PinterestItem[] {
  if (exclusionReason(product)) return [];
  const pid = numericId(product.id ?? product.slug);
  const photos = productPhotos(product);
  const colors = new Set(product.variants.map((v) => colorOf(v) ?? ""));
  const description =
    plain(product.description, 5000) || plain(product.editorialHeadline, 5000) || product.name;
  const category = googleCategory(product.taxonomyCategory?.id);

  return product.variants
    .filter((v) => v.price > 0 && variantAvailability(v) === "https://schema.org/InStock")
    .flatMap((v) => {
      const vid = numericId(v.id);
      const color = option(v, /colou?r/i);
      const image = variantImage(product, v, photos);
      // No photo of this colorway: leave the variant out rather than show another color.
      if (!image) return [];
      const extra = photos
        .filter((d) => d.url !== image)
        .filter((d) => colors.size <= 1 || (color && showsColor(d, color)))
        .map((d) => absoluteImageUrl(d.url))
        .slice(0, 10);
      return [{
        id: `shopify_US_${pid}_${vid}`,
        item_group_id: pid,
        title: feedTitle(product),
        description,
        link: `${PINTEREST_SITE_URL}/shop/${product.slug}?variant=${vid}`,
        image_link: absoluteImageUrl(image),
        additional_image_link: extra,
        price: `${v.price.toFixed(2)} USD`,
        availability: "in stock" as const,
        brand: product.brand,
        gtin: validGtin(v.barcode),
        google_product_category: category,
        condition: "new" as const,
        gender: gender(product),
        age_group: "adult" as const,
        size: size(v),
        color,
      }];
    });
}

const xml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // Strip characters XML 1.0 does not allow.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");

function el(tag: string, value: string | undefined): string {
  return value ? `      <${tag}>${xml(value)}</${tag}>\n` : "";
}

export function itemsToRss(items: PinterestItem[]): string {
  const body = items
    .map(
      (i) =>
        "    <item>\n" +
        el("g:id", i.id) +
        el("g:item_group_id", i.item_group_id) +
        el("title", i.title) +
        el("description", i.description) +
        el("link", i.link) +
        el("g:image_link", i.image_link) +
        i.additional_image_link.map((u) => el("g:additional_image_link", u)).join("") +
        el("g:price", i.price) +
        el("g:availability", i.availability) +
        el("g:brand", i.brand) +
        el("g:gtin", i.gtin) +
        el("g:google_product_category", i.google_product_category) +
        el("g:condition", i.condition) +
        el("g:gender", i.gender) +
        el("g:age_group", i.age_group) +
        el("g:size", i.size) +
        el("g:color", i.color) +
        "    </item>\n",
    )
    .join("");
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n' +
    "  <channel>\n" +
    "    <title>Mully</title>\n" +
    `    <link>${PINTEREST_SITE_URL}/shop</link>\n` +
    "    <description>Mully golf apparel and gear</description>\n" +
    body +
    "  </channel>\n" +
    "</rss>\n"
  );
}
