import { absoluteImageUrl } from "./variantPhotoOverrides";
import type { ShopifyProduct, ShopifyProductVariant } from "./shopify";
import { SITE_URL } from "./seo";
import { RETURN_RULES, STORE_CREDIT_RETURN_FEE } from "./returns/policy";

const plain = (html = "") => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const numericId = (gid: string) => gid.split("/").pop() || gid;

const FINAL_SALE_TAGS = new Set(["final-sale", "final sale", "finalsale"]);
const COLOR_OPTION = /^colou?r$/i;
const SIZE_OPTION = /^(size|waist|inseam|length)$/i;

/**
 * schema.org availability for one Shopify variant, matching what the Shopify
 * Google & YouTube channel sends to Merchant Center: a variant Shopify will
 * sell (including "continue selling when out of stock" sizes) is in_stock,
 * anything else is out_of_stock. PreOrder is not used because the feed never
 * sends preorder, and a page/feed mismatch causes Merchant Center
 * availability disapprovals.
 */
export function variantAvailability(v: { availableForSale: boolean }): string {
  return v.availableForSale ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
}

/**
 * Returns the barcode as a GTIN only when it is 8, 12, 13 or 14 digits with a
 * valid GS1 check digit. Anything else (internal codes, blanks) is dropped so
 * we never publish an invalid gtin.
 */
export function validGtin(barcode?: string | null): string | undefined {
  const code = (barcode ?? "").trim();
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(code)) return undefined;
  if (/^0+$/.test(code)) return undefined;
  const digits = code.split("").map(Number);
  const check = digits.pop()!;
  const sum = digits
    .reverse()
    .reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check ? code : undefined;
}

/**
 * Return policy taken from the same rules /returns and /policies/refund use
 * (src/lib/returns/policy.ts): store credit, less a flat return shipping fee.
 */
function returnPolicy() {
  return {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "US",
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: RETURN_RULES.pro_shop.windowDays,
    returnMethod: "https://schema.org/ReturnByMail",
    refundType: "https://schema.org/StoreCreditRefund",
    returnFees: "https://schema.org/ReturnShippingFees",
    returnShippingFeesAmount: { "@type": "MonetaryAmount", value: STORE_CREDIT_RETURN_FEE, currency: "USD" },
  };
}

const optionLabel = (v: ShopifyProductVariant) =>
  v.selectedOptions.filter((o) => o.value !== "Default Title").map((o) => o.value).join(" / ");

/**
 * Product structured data for a PDP. Prices and stock come straight from the
 * Shopify product the page rendered. Products with options become a
 * ProductGroup with one Product per variant; single-variant products stay a
 * plain Product. No ratings are emitted because PDPs have no first-party
 * review data. shippingDetails is omitted because US rates are
 * carrier-calculated at checkout, so there is no fixed rate or speed to state.
 */
export function productJsonLd(product: ShopifyProduct) {
  const url = `${SITE_URL}/shop/${product.slug}`;
  const finalSale = (product.tags ?? []).some((t) => FINAL_SALE_TAGS.has(t.toLowerCase()));
  const brand = { "@type": "Brand", name: product.brand };
  const description = plain(product.description).slice(0, 5000) || undefined;
  const images = (product.images ?? []).slice(0, 6).map(absoluteImageUrl);

  const offerFor = (v: ShopifyProductVariant) => ({
    "@type": "Offer",
    price: (v.price ?? product.price).toFixed(2),
    priceCurrency: "USD",
    availability: variantAvailability(v),
    itemCondition: "https://schema.org/NewCondition",
    url: `${url}?variant=${numericId(v.id)}`,
    ...(finalSale ? {} : { hasMerchantReturnPolicy: returnPolicy() }),
  });

  const identifiers = (v: ShopifyProductVariant) => ({
    sku: v.sku || undefined,
    gtin: validGtin(v.barcode),
  });

  const variants = product.variants ?? [];
  const hasOptions =
    variants.length > 1 || variants.some((v) => v.selectedOptions.some((o) => o.value !== "Default Title"));

  if (!hasOptions) {
    const v = variants[0];
    return {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.name,
      brand,
      description,
      image: images,
      url,
      category: product.collection || undefined,
      ...(v ? identifiers(v) : {}),
      offers: v ? [offerFor(v)] : [],
    };
  }

  const groupId = numericId(product.id ?? product.slug);
  const optionNames = new Set(variants.flatMap((v) => v.selectedOptions.map((o) => o.name)));
  const variesBy = [
    ...(Array.from(optionNames).some((n) => COLOR_OPTION.test(n)) ? ["https://schema.org/color"] : []),
    ...(Array.from(optionNames).some((n) => SIZE_OPTION.test(n)) ? ["https://schema.org/size"] : []),
  ];

  return {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    productGroupID: groupId,
    name: product.name,
    brand,
    description,
    image: images,
    url,
    category: product.collection || undefined,
    variesBy: variesBy.length ? variesBy : undefined,
    hasVariant: variants.map((v) => {
      const color = v.selectedOptions.find((o) => COLOR_OPTION.test(o.name))?.value;
      const size = v.selectedOptions
        .filter((o) => SIZE_OPTION.test(o.name))
        .map((o) => o.value)
        .join(" / ");
      const label = optionLabel(v);
      return {
        "@type": "Product",
        name: label ? `${product.name} - ${label}` : product.name,
        ...identifiers(v),
        color: color || undefined,
        size: size || undefined,
        image: v.image ? absoluteImageUrl(v.image) : images[0],
        inProductGroupWithID: groupId,
        offers: offerFor(v),
      };
    }),
  };
}
