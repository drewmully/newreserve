/**
 * Shopify Files images the CMO pulled from the site because they are not
 * verified vendor photos. The files stay in Shopify; we just never render
 * them. Each one maps to the vendor's own studio shot for the same variant
 * from that product's Shopify media, or to null when the product has no
 * vendor shot (that image is dropped instead).
 */
const CDN = "https://cdn.shopify.com/s/files/1/0561/0530/4256/files/";

export const UNVERIFIED_IMAGE_REPLACEMENTS: Record<string, string | null> = {
  // Duck Head Classic Fit Gold School Chino, Khaki
  "mully-fall-2026-36.jpg": `${CDN}DGC-K-1.jpg?v=1790961350`,
  // Rhone Commuter Polo, True Navy Oxford
  "mully-fall-2026-22.jpg": `${CDN}RCP-TNO-1.jpg?v=1790961292`,
  // Winston Golf Tour Towel, White / Green Stripes: no vendor shot in Shopify media
  "mully-fall-2026-41.jpg": null,
  // Named like vendor files but not vendor photos (Carl, 12/8). Dropped from
  // every gallery and card; each product keeps its verified primary photo.
  "ols-o-1.jpg": null, // Olydoe Pima Long Sleeve Polo, Oceana
  "oqz-hg-1.jpg": null, // Olydoe Merino Ponte Quarter Zip, Highland Green
  "dld-s-3.jpg": null, // Duck Head Long Drive, Stone
  "dld-s-4.jpg": null, // Duck Head Long Drive, Stone
  "dld-ug-1.jpg": null, // Duck Head Long Drive, Ultimate Grey
  "qg-bristol-navy-01.jpg": null, // Quiet Golf Bristol Polo Sweater, Navy
  "rcp-tno-2.jpg": null, // Rhone Commuter Polo, True Navy Oxford (only -1 is verified)
  "rcp-tno-3.jpg": null,
  "rcp-tno-4.jpg": null,
  "rcp-tno-5.jpg": null,
  "rhone-back-nine-knit-polo-toasted-oat-04.jpg": null, // unconfirmed (Carl, 12/8)
};

export const UNVERIFIED_IMAGE_FILES = Object.keys(UNVERIFIED_IMAGE_REPLACEMENTS);

function fileName(url: string): string {
  const path = url.split(/[?#]/)[0];
  return decodeURIComponent(path.slice(path.lastIndexOf("/") + 1)).toLowerCase();
}

export function isUnverifiedImage(url: string | null | undefined): boolean {
  return !!url && fileName(url) in UNVERIFIED_IMAGE_REPLACEMENTS;
}

/** The URL to render: unchanged, the vendor replacement, or null to drop it. */
export function verifiedImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const name = fileName(url);
  return name in UNVERIFIED_IMAGE_REPLACEMENTS ? UNVERIFIED_IMAGE_REPLACEMENTS[name] : url;
}

/** Swap or drop unverified images in a gallery, keeping order and the first alt per URL. */
export function verifiedImageList<T extends { url: string }>(images: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const img of images) {
    const url = verifiedImageUrl(img.url);
    if (!url || seen.has(fileName(url))) continue;
    seen.add(fileName(url));
    out.push({ ...img, url });
  }
  return out;
}
