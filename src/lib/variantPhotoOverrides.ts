/**
 * Variant photos served from the repo when the right file is not (yet) in
 * the product's Shopify media. Each override becomes that variant's image and
 * leads the product gallery; the existing Shopify media stays after it.
 *
 * Winston Tour Towel, White / Green Stripes (SKU 40002GRN, the only in-stock
 * color): Winston's official folded packshot, 40002_TourTowel_WhiteGreen_Folded.jpg
 * (verified by Carl, 12/8), resized to 1200px for the web.
 */
export interface VariantPhotoOverride {
  productSlug: string;
  variantId: string;
  url: string;
  altText: string;
}

export const VARIANT_PHOTO_OVERRIDES: VariantPhotoOverride[] = [
  {
    productSlug: "winston-golf-tour-towel",
    variantId: "gid://shopify/ProductVariant/50380713164992",
    url: "/images/products/winston-tour-towel-white-green-folded.jpg",
    altText: "Winston Golf Tour Towel, White / Green Stripes",
  },
];

type ProductLike = {
  slug: string;
  images: string[];
  imageDetails?: { url: string; altText?: string | null }[];
  variants: { id: string; image?: string; imageAltText?: string | null }[];
};

export function applyVariantPhotoOverrides<P extends ProductLike>(product: P): P {
  const overrides = VARIANT_PHOTO_OVERRIDES.filter((o) => o.productSlug === product.slug);
  if (overrides.length === 0) return product;
  const lead = overrides.filter((o) => !product.images.includes(o.url));
  return {
    ...product,
    images: [...lead.map((o) => o.url), ...product.images],
    ...(product.imageDetails
      ? { imageDetails: [...lead.map((o) => ({ url: o.url, altText: o.altText })), ...product.imageDetails] }
      : {}),
    variants: product.variants.map((v) => {
      const o = overrides.find((x) => x.variantId === v.id);
      return o ? { ...v, image: o.url, imageAltText: o.altText } : v;
    }),
  };
}

/** Repo-served photos are site-relative; feeds, JSON-LD and emails need absolute URLs. */
export function absoluteImageUrl(url: string): string {
  return url.startsWith("/") ? `https://www.mymully.com${url}` : url;
}
