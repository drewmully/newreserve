import type { Metadata } from "next";
import type { ShopifyProduct } from "./shopify";
import { SITE_URL } from "./seo";
import { absoluteImageUrl } from "./variantPhotoOverrides";
import { variantAvailability } from "./productJsonLd";

const plain = (html = "") => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

/**
 * Pinterest Rich Pin / Open Graph product data for a PDP, built from the live
 * Shopify product the page renders. Nothing is hard-coded: price is the
 * default (first sellable) variant's price, availability uses the same rule
 * as the product JSON-LD and the Pinterest feed (any variant Shopify will
 * sell is "in stock"), and the image is the first product image.
 */
export function productOpenGraph(product: ShopifyProduct) {
  const url = `${SITE_URL}/shop/${product.slug}`;
  const description =
    plain(product.description).slice(0, 500) ||
    plain(product.editorialHeadline).slice(0, 500) ||
    product.name;
  const firstImage = product.images?.[0];
  const image = firstImage ? absoluteImageUrl(firstImage) : undefined;
  const inStock = (product.variants ?? []).some(
    (v) => variantAvailability(v) === "https://schema.org/InStock",
  );
  return {
    title: product.name,
    description,
    url,
    image,
    imageAlt: product.imageDetails?.[0]?.altText || product.name,
    priceAmount: product.price > 0 ? product.price.toFixed(2) : undefined,
    priceCurrency: "USD",
    availability: inStock ? "in stock" : "out of stock",
    brand: product.brand || undefined,
  };
}

export type ProductOpenGraph = ReturnType<typeof productOpenGraph>;

/**
 * Next metadata for the og:title/description/url/image and Twitter tags.
 * og:type is left out here on purpose: Next only emits og:type for its own
 * type list, which has no "product", so the page renders og:type and the
 * product:* tags itself (see productMetaTags).
 */
export function productOpenGraphMetadata(og: ProductOpenGraph): Pick<Metadata, "openGraph" | "twitter"> {
  const images = og.image ? [{ url: og.image, alt: og.imageAlt }] : undefined;
  return {
    openGraph: {
      title: og.title,
      description: og.description,
      url: og.url,
      siteName: "Mully",
      ...(images ? { images } : {}),
    },
    twitter: {
      card: og.image ? "summary_large_image" : "summary",
      title: og.title,
      description: og.description,
      ...(og.image ? { images: [og.image] } : {}),
    },
  };
}

/** property/content pairs rendered as <meta property> tags on the PDP. */
export function productMetaTags(og: ProductOpenGraph): Array<{ property: string; content: string }> {
  const tags: Array<{ property: string; content: string | undefined }> = [
    { property: "og:type", content: "product" },
    { property: "product:price:amount", content: og.priceAmount },
    { property: "product:price:currency", content: og.priceAmount ? og.priceCurrency : undefined },
    { property: "product:availability", content: og.availability },
    { property: "product:brand", content: og.brand },
  ];
  return tags.filter((t): t is { property: string; content: string } => Boolean(t.content));
}
