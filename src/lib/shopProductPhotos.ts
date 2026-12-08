import type { ShopifyProduct } from "./shopify";
import prepared from "./shopProductPhotos.json";

/** Never show an old prepared photo after the merchant changes the catalog image. */
type CardPhotoVariant = { availableForSale: boolean; currentlyNotInStock?: boolean; image?: string };

/**
 * Photo for a whole-product card (rails, gift grids, single-color cards).
 * When no in-stock variant uses the catalog primary photo, show the first
 * in-stock variant's own photo instead, so a card never leads with a color
 * that can't ship. Color-specific views (PDP gallery, per-color cards) keep
 * using shopProductPhoto.
 */
export function shopCardPhoto(p: Pick<ShopifyProduct, "slug" | "images"> & { variants?: CardPhotoVariant[] }): string {
  const inStock = (p.variants ?? []).filter((v) => v.availableForSale && !v.currentlyNotInStock);
  const primary = p.images[0];
  if (inStock.length && !inStock.some((v) => !v.image || v.image === primary)) {
    const lead = inStock.find((v) => v.image)?.image;
    if (lead) return lead;
  }
  return shopProductPhoto(p);
}

export function shopProductPhoto(p: Pick<ShopifyProduct, "slug" | "images">): string {
  const photo = prepared.find((row) => row.slug === p.slug);
  return photo && photo.catalogPrimary === p.images[0]
    ? photo.prepared
    : p.images[0] || "";
}

/**
 * Brands that only shoot full-bleed studio photos (no white flat-lays). Their
 * cards fill the frame, anchored a little above center so heads and hangers
 * stay in the square crop.
 */
const FULL_BLEED_PREFIXES = ["sloat-"];
export function isFullBleedProduct(slug: string): boolean {
  return FULL_BLEED_PREFIXES.some((prefix) => slug.startsWith(prefix));
}
export const FULL_BLEED_POSITION = "50% 30%";

const names: Record<string, string> = {
  "quiet-golf-remy-polo-active-pique": "Remy Polo",
  "rhone-delta-pique-polo": "Delta Piqué Polo",
  "rhone-commuter-pant": "Commuter Pant",
  "rhone-commuter-short-7": 'Commuter Short · 7"',
  "rhone-commuter-1-4-zip": "Commuter Quarter-Zip",
  "duckhead-fremont-sport-performance-quilted-vest-brandy-brown": "Fremont Quilted Vest",
  "olydoe-og-supima-hollow-polo": "Supima Hollow Polo",
  "duckhead-classic-fit-gold-school-chino-khaki": "Gold School Chino",
  "voice-caddie-laser-fit": "Laser Fit Rangefinder",
  "blue-tees-player-gps-speaker": "Player+ GPS Speaker",
  "garmin-approach-s70": "Approach S70",
  "bushnell-tour-v7-shift": "Tour V7 Shift",
  "winston-solid-tradition-leather-headcover": "Tradition Leather Headcover",
};

export function shopProductLabel(p: Pick<ShopifyProduct, "slug" | "name">): string {
  return names[p.slug] || p.name.replace(/^(Olydoe|Rhone|Quiet Golf|Technically Golf|Primo|Duck Head|Winston|Leon|Stitch|Jolly Golf|Sloat) /, "");
}
