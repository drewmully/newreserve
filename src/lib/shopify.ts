/**
 * Shopify Storefront API client — usable from Server and Client Components.
 *
 * Required env vars:
 *   NEXT_PUBLIC_SHOPIFY_STOREFRONT_TOKEN — public Storefront access token
 *   NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN     — e.g. "my-store.myshopify.com"
 *
 * Collections used:
 *   reserve-pro-shop   — main Pro Shop
 *   private-releases   — exclusive member drops
 */

import { applyVariantPhotoOverrides, VARIANT_PHOTO_OVERRIDES } from "./variantPhotoOverrides";
import { recordJourneyCart } from "./analytics/journeyClient";

export const PRO_SHOP_COLLECTION_HANDLE =
  process.env.NEXT_PUBLIC_SHOPIFY_PRO_SHOP_COLLECTION_HANDLE ??
  "reserve-pro-shop";
export const PRIVATE_RELEASES_COLLECTION_HANDLE =
  process.env.NEXT_PUBLIC_SHOPIFY_PRIVATE_RELEASES_COLLECTION_HANDLE ??
  "private-releases";
export const DESTINATIONS_COLLECTION_HANDLE =
  process.env.NEXT_PUBLIC_SHOPIFY_DESTINATIONS_COLLECTION_HANDLE ??
  "destinations";

function requireEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Missing required env var: ${name}. ` +
        "Add it to your .env.local (client) and deployment environment."
    );
  }
  return value;
}

function getStorefrontDomain(): string {
  return requireEnv(
    "NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN",
    process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN
  );
}

function getStorefrontToken(): string {
  return requireEnv(
    "NEXT_PUBLIC_SHOPIFY_STOREFRONT_TOKEN",
    process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_TOKEN
  );
}

function getStorefrontEndpoint(): string {
  return `https://${getStorefrontDomain()}/api/2024-10/graphql.json`;
}

async function storefrontFetch<T>(
  query: string,
  variables?: Record<string, unknown>,
  revalidate?: number
): Promise<T> {
  const opts: RequestInit & { next?: { revalidate?: number } } = {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": getStorefrontToken(),
    },
    body: JSON.stringify({ query, variables }),
  };

  if (revalidate !== undefined) {
    opts.next = { revalidate };
  }

  const res = await fetch(getStorefrontEndpoint(), opts);
  if (!res.ok) {
    throw new Error(`Shopify Storefront ${res.status}: ${await res.text()}`);
  }

  const json = (await res.json()) as {
    data: T;
    errors?: { message: string }[];
  };

  if (json.errors?.length) {
    throw new Error(`Shopify GQL errors: ${JSON.stringify(json.errors)}`);
  }

  return json.data;
}

// ─── Public types ─────────────────────────────────────────────────────────────

export interface ShopifyProduct {
  /** Shopify product GID. Optional: pseudo-products and older callers don't carry one. */
  id?: string;
  slug: string;
  name: string;
  brand: string;
  collection: string;
  /** Retail / compare-at price */
  price: number;
  /** Member / reserve price (Shopify variant price) */
  reservePrice: number;
  images: string[];
  imageDetails?: ShopifyProductImage[];
  /** Shopify Standard Product Taxonomy category (null when unset). */
  taxonomyCategory?: { id: string; name: string } | null;
  description: string;
  material: string;
  aboutBrand: string;
  whyWeLikeIt: string;
  sizing: string;
  /** Single-sentence editorial hook (custom.editorial_headline). */
  editorialHeadline?: string;
  /** Multi-paragraph editorial deep copy (custom.editorial_body). */
  editorialBody?: string;
  /** Bullet list of product features (one per line). custom.features */
  features?: string;
  /** Bullet list of fit-and-sizing notes (one per line). custom.fit_notes */
  fitNotes?: string;
  /** Bullet list of material and care notes (one per line). custom.materials_bullets */
  materialsBullets?: string;
  /** Numeric average rating, e.g. 4.5. custom.rating */
  rating?: number;
  /** Total review count, e.g. 1103. custom.review_count */
  reviewCount?: number;
  /** Outbound URL to full reviews on the brand's site. custom.reviews_url */
  reviewsUrl?: string;
  /** Pre-order ship estimate in weeks when the product is sold out. custom.pre_order_eta_weeks */
  preOrderEtaWeeks?: number;
  /** PDP breadcrumb subcategory label (e.g. "5 Pocket Pants"). custom.subcategory */
  subcategory?: string;
  /**
   * JSON string with the Ways to Wear outfits for this product.
   * Shape: [{ "name": "Saturday round", "handles": ["other-product-slug", ...] }]
   * The current product itself is added as "This Item" at render time.
   * custom.outfits
   */
  outfitsJson?: string;
  /** Optional short badge shown after the product name (e.g. "Bestseller"). custom.badge */
  badge?: string;
  options: ShopifyProductOption[];
  variants: ShopifyProductVariant[];
  /** First variant GID — required for cart mutations. Undefined if Shopify returned no variants. */
  variantId: string | undefined;
  /** Shopify collection handles this product belongs to (filled when merging collection queries). */
  sourceCollections?: string[];
  /** Product tags from Shopify Admin. Used by /shop for gift-tier merchandising.
   *  Optional so editorial/affiliate/destination-derived pseudo-products don't
   *  need to carry an empty array. */
  tags?: string[];
}

export interface ShopifyProductOption {
  name: string;
  values: string[];
}

export interface ShopifySelectedOption {
  name: string;
  value: string;
}

export interface ShopifyProductImage {
  url: string;
  altText?: string | null;
}

export interface ShopifyProductVariant {
  id: string;
  title: string;
  price: number;
  reservePrice: number;
  availableForSale: boolean;
  /** Shopify allows checkout but has no physical stock for this option. */
  currentlyNotInStock?: boolean;
  /** Merchant SKU from Shopify (null when the variant has none). */
  sku?: string | null;
  /** Barcode (UPC/EAN/ISBN) from Shopify, unvalidated. */
  barcode?: string | null;
  image?: string;
  imageAltText?: string | null;
  selectedOptions: ShopifySelectedOption[];
}

export interface CartLineInput {
  merchandiseId: string;
  quantity: number;
  /** Subscription selling plan (e.g. Mully Access monthly). */
  sellingPlanId?: string;
  attributes?: Array<{ key: string; value: string }>;
}

export interface CartLineUpdateInput {
  id: string;
  quantity: number;
}

export interface BuyerIdentityInput {
  email?: string;
  phone?: string;
  countryCode?: string;
}

export interface CartAttributeInput {
  key: string;
  value: string;
}

export interface ShopifyCartLine {
  id: string;
  variantId: string;
  variantTitle?: string;
  productSlug: string;
  productName: string;
  brand: string;
  price: number;
  /** Full retail price — always the Shopify variant price before any discount */
  retailPrice: number;
  image?: string;
  quantity: number;
}

export interface ShopifyCart {
  id: string;
  checkoutUrl: string;
  lines: ShopifyCartLine[];
  totalAmount: number;
  orderDiscountAmount?: number;
  currency: string;
  discountCodes?: Array<{ code: string; applicable: boolean }>;
  /** Names of discounts that took money off (automatic titles or codes). */
  discountLabels?: string[];
  /** Dollars taken off per discount title or code, order and line level. */
  discountAmounts?: Record<string, number>;
}

interface CollectionProductsGroup {
  handle: string;
  products: ShopifyProduct[];
}

// ─── Raw GQL shapes ───────────────────────────────────────────────────────────

interface RawVariant {
  id: string;
  title: string;
  price: { amount: string; currencyCode: string };
  compareAtPrice: { amount: string; currencyCode: string } | null;
  availableForSale: boolean;
  currentlyNotInStock?: boolean;
  sku?: string | null;
  barcode?: string | null;
  image: { url: string; altText?: string | null } | null;
  selectedOptions: Array<{ name: string; value: string }>;
}

interface RawProduct {
  id?: string;
  handle: string;
  title: string;
  vendor: string;
  productType: string;
  category?: { id: string; name: string } | null;
  description: string;
  tags: string[];
  options: Array<{ name: string; values: string[] }>;
  variants: { nodes: RawVariant[] };
  images: { nodes: Array<{ url: string; altText?: string | null }> };
  materialMeta: { value: string } | null;
  aboutBrandMeta: { value: string } | null;
  whyWeLikeItMeta: { value: string } | null;
  sizingMeta: { value: string } | null;
  editorialHeadlineMeta: { value: string } | null;
  editorialBodyMeta: { value: string } | null;
  featuresMeta: { value: string } | null;
  fitNotesMeta: { value: string } | null;
  materialsBulletsMeta: { value: string } | null;
  ratingMeta: { value: string } | null;
  reviewCountMeta: { value: string } | null;
  reviewsUrlMeta: { value: string } | null;
  preOrderEtaWeeksMeta: { value: string } | null;
  subcategoryMeta: { value: string } | null;
  outfitsMeta: { value: string } | null;
  badgeMeta: { value: string } | null;
}

interface RawCartLine {
  id: string;
  quantity: number;
  cost?: { totalAmount: { amount: string } };
  discountAllocations?: RawDiscountAllocation[];
  merchandise: {
    id: string;
    title?: string;
    price: { amount: string; currencyCode: string };
    image?: { url: string } | null;
    product: {
      handle: string;
      title: string;
      vendor: string;
      images: { nodes: Array<{ url: string }> };
    };
  };
}

interface RawCart {
  id: string;
  checkoutUrl: string;
  cost: { totalAmount: { amount: string; currencyCode: string } };
  lines: { nodes: RawCartLine[] };
  discountCodes?: Array<{ code: string; applicable: boolean }>;
  discountAllocations?: RawDiscountAllocation[];
}

interface RawDiscountAllocation {
  discountedAmount: { amount: string };
  title?: string;
  code?: string;
}

/** Names of discounts that actually took money off, order and line level. */
function discountLabels(raw: RawCart): string[] {
  const all = [...(raw.discountAllocations ?? []), ...raw.lines.nodes.flatMap((l) => l.discountAllocations ?? [])];
  const names = all.filter((a) => Number(a.discountedAmount.amount) > 0).map((a) => a.title || a.code || "").filter(Boolean);
  return [...new Set(names)];
}

/** Dollars per discount title/code, summed across order and line allocations. */
function discountAmounts(raw: RawCart): Record<string, number> {
  const all = [...(raw.discountAllocations ?? []), ...raw.lines.nodes.flatMap((l) => l.discountAllocations ?? [])];
  const out: Record<string, number> = {};
  for (const a of all) {
    const name = a.title || a.code || "";
    const amount = Number(a.discountedAmount.amount);
    if (!name || !(amount > 0)) continue;
    out[name] = Math.round(((out[name] ?? 0) + amount) * 100) / 100;
  }
  return out;
}

// ─── Mappers ──────────────────────────────────────────────────────────────────

export const MEMBER_DISCOUNT_RATE = 0.15;
const MEMBER_DISCOUNT = MEMBER_DISCOUNT_RATE;

function mapVariant(raw: RawVariant): ShopifyProductVariant {
  const price = parseFloat(raw.price.amount);
  const reservePrice = Math.round(price * (1 - MEMBER_DISCOUNT) * 100) / 100;

  return {
    id: raw.id,
    title: raw.title,
    price,
    reservePrice,
    availableForSale: raw.availableForSale,
    currentlyNotInStock: raw.currentlyNotInStock ?? false,
    sku: raw.sku || null,
    barcode: raw.barcode || null,
    image: raw.image?.url,
    imageAltText: raw.image?.altText ?? null,
    selectedOptions: raw.selectedOptions,
  };
}

function mapProduct(raw: RawProduct): ShopifyProduct {
  return applyVariantPhotoOverrides(mapShopifyProduct(raw));
}

function mapShopifyProduct(raw: RawProduct): ShopifyProduct {
  const variants = raw.variants.nodes.map(mapVariant);
  const defaultVariant =
    variants.find((variant) => variant.availableForSale) ?? variants[0];

  return {
    id: raw.id,
    slug: raw.handle,
    name: raw.title,
    brand: raw.vendor,
    collection: raw.productType || "Accessories",
    price: defaultVariant?.price ?? 0,
    reservePrice: defaultVariant?.reservePrice ?? 0,
    images: raw.images.nodes.map((img) => img.url),
    taxonomyCategory: raw.category ?? null,
    imageDetails: raw.images.nodes.map((img) => ({
      url: img.url,
      altText: img.altText ?? null,
    })),
    description: raw.description,
    material: raw.materialMeta?.value ?? "",
    aboutBrand: raw.aboutBrandMeta?.value ?? "",
    whyWeLikeIt: raw.whyWeLikeItMeta?.value ?? "",
    sizing: raw.sizingMeta?.value ?? "",
    editorialHeadline: raw.editorialHeadlineMeta?.value ?? "",
    editorialBody: raw.editorialBodyMeta?.value ?? "",
    features: raw.featuresMeta?.value ?? "",
    fitNotes: raw.fitNotesMeta?.value ?? "",
    materialsBullets: raw.materialsBulletsMeta?.value ?? "",
    rating: raw.ratingMeta?.value ? Number(raw.ratingMeta.value) : undefined,
    reviewCount: raw.reviewCountMeta?.value ? Number(raw.reviewCountMeta.value) : undefined,
    reviewsUrl: raw.reviewsUrlMeta?.value ?? "",
    preOrderEtaWeeks: raw.preOrderEtaWeeksMeta?.value ? Number(raw.preOrderEtaWeeksMeta.value) : undefined,
    subcategory: raw.subcategoryMeta?.value ?? "",
    outfitsJson: raw.outfitsMeta?.value ?? "",
    badge: raw.badgeMeta?.value ?? "",
    options: raw.options.map((option) => ({
      name: option.name,
      values: option.values,
    })),
    variants,
    variantId: defaultVariant?.id,
    tags: raw.tags ?? [],
  };
}

function mapCart(raw: RawCart): ShopifyCart {
  return {
    id: raw.id,
    checkoutUrl: raw.checkoutUrl,
    totalAmount: parseFloat(raw.cost.totalAmount.amount),
    orderDiscountAmount: (raw.discountAllocations ?? []).reduce((sum, d) => sum + Number(d.discountedAmount.amount), 0),
    currency: raw.cost.totalAmount.currencyCode,
    discountCodes: raw.discountCodes,
    discountLabels: discountLabels(raw),
    discountAmounts: discountAmounts(raw),
    lines: raw.lines.nodes.map((line) => {
      const retailPrice = parseFloat(line.merchandise.price.amount);
      return {
        id: line.id,
        variantId: line.merchandise.id,
        variantTitle: line.merchandise.title,
        productSlug: line.merchandise.product.handle,
        productName: line.merchandise.product.title,
        brand: line.merchandise.product.vendor,
        price: line.cost && line.quantity > 0 ? parseFloat(line.cost.totalAmount.amount) / line.quantity : retailPrice,
        retailPrice,
        // The chosen color's photo, not the product's first (often another color).
        image:
          VARIANT_PHOTO_OVERRIDES.find((o) => o.variantId === line.merchandise.id)?.url ??
          line.merchandise.image?.url ??
          line.merchandise.product.images.nodes[0]?.url,
        quantity: line.quantity,
      };
    }),
  };
}

// ─── GQL field strings ────────────────────────────────────────────────────────

const PRODUCT_FIELDS = `
  id
  handle
  title
  vendor
  productType
  category { id name }
  description
  tags
  options {
    name
    values
  }
  variants(first: 250) {
    nodes {
      id
      title
      price { amount currencyCode }
      compareAtPrice { amount currencyCode }
      availableForSale
      currentlyNotInStock
      sku
      barcode
      image {
        url
        altText
      }
      selectedOptions {
        name
        value
      }
    }
  }
  images(first: 30) {
    nodes {
      url
      altText
    }
  }
  materialMeta: metafield(namespace: "custom", key: "material") { value }
  aboutBrandMeta: metafield(namespace: "custom", key: "about_brand") { value }
  whyWeLikeItMeta: metafield(namespace: "custom", key: "why_we_like_it") { value }
  sizingMeta: metafield(namespace: "custom", key: "sizing") { value }
  editorialHeadlineMeta: metafield(namespace: "custom", key: "editorial_headline") { value }
  editorialBodyMeta: metafield(namespace: "custom", key: "editorial_body") { value }
  featuresMeta: metafield(namespace: "custom", key: "features") { value }
  fitNotesMeta: metafield(namespace: "custom", key: "fit_notes") { value }
  materialsBulletsMeta: metafield(namespace: "custom", key: "materials_bullets") { value }
  ratingMeta: metafield(namespace: "custom", key: "rating") { value }
  reviewCountMeta: metafield(namespace: "custom", key: "review_count") { value }
  reviewsUrlMeta: metafield(namespace: "custom", key: "reviews_url") { value }
  preOrderEtaWeeksMeta: metafield(namespace: "custom", key: "pre_order_eta_weeks") { value }
  subcategoryMeta: metafield(namespace: "custom", key: "subcategory") { value }
  outfitsMeta: metafield(namespace: "custom", key: "outfits") { value }
  badgeMeta: metafield(namespace: "custom", key: "badge") { value }
`;

const CART_LINE_FIELDS = `
  id
  quantity
  cost { totalAmount { amount } }
  discountAllocations { discountedAmount { amount } ... on CartAutomaticDiscountAllocation { title } ... on CartCodeDiscountAllocation { code } ... on CartCustomDiscountAllocation { title } }
  merchandise {
    ... on ProductVariant {
      id
      title
      price { amount currencyCode }
      image { url }
      product {
        handle
        title
        vendor
        images(first: 1) { nodes { url } }
      }
    }
  }
`;

const CART_FIELDS = `
  id
  checkoutUrl
  discountCodes { code applicable }
  discountAllocations { discountedAmount { amount } ... on CartAutomaticDiscountAllocation { title } ... on CartCodeDiscountAllocation { code } ... on CartCustomDiscountAllocation { title } }
  cost { totalAmount { amount currencyCode } }
  lines(first: 100) {
    nodes { ${CART_LINE_FIELDS} }
  }
`;

// ─── Product queries ──────────────────────────────────────────────────────────

export async function getCollectionProducts(
  collectionHandle: string,
  newestFirst = false,
): Promise<ShopifyProduct[]> {
  // Refresh the curated assortment and keep preorder availability current.
  const query = `
    query CollectionProductsV6($handle: String!, $sortKey: ProductCollectionSortKeys!, $reverse: Boolean!) {
      collection(handle: $handle) {
        products(first: 50, sortKey: $sortKey, reverse: $reverse) {
          nodes { ${PRODUCT_FIELDS} }
        }
      }
    }
  `;

  const data = await storefrontFetch<{
    collection: { products: { nodes: RawProduct[] } } | null;
  }>(query, { handle: collectionHandle, sortKey: newestFirst ? "CREATED" : "COLLECTION_DEFAULT", reverse: newestFirst }, 60);

  return (data.collection?.products.nodes ?? []).map(mapProduct);
}

export async function getProductByHandle(
  handle: string
): Promise<ShopifyProduct | null> {
  // Match the collection cache generation after the assortment migration.
  const query = `
    query ProductByHandleV5($handle: String!) {
      product(handle: $handle) { ${PRODUCT_FIELDS} }
    }
  `;

  const data = await storefrontFetch<{ product: RawProduct | null }>(
    query,
    { handle },
    60
  );

  return data.product ? mapProduct(data.product) : null;
}

/**
 * Merge product lists coming from multiple collection handles.
 * Deduplicates by slug and keeps track of source collection handles.
 */
export function mergeCollectionProductsBySlug(
  groups: CollectionProductsGroup[]
): ShopifyProduct[] {
  const bySlug = new Map<string, ShopifyProduct>();

  for (const group of groups) {
    for (const product of group.products) {
      const existing = bySlug.get(product.slug);
      if (!existing) {
        bySlug.set(product.slug, {
          ...product,
          sourceCollections: [group.handle],
        });
        continue;
      }

      bySlug.set(product.slug, {
        ...existing,
        sourceCollections: Array.from(
          new Set([...(existing.sourceCollections ?? []), group.handle])
        ),
      });
    }
  }

  return Array.from(bySlug.values());
}

/** First selling plan on a product, or null when none is published yet. */
export async function getFirstSellingPlanId(handle: string): Promise<string | null> {
  const data = await storefrontFetch<{
    product: { sellingPlanGroups: { nodes: Array<{ sellingPlans: { nodes: Array<{ id: string }> } }> } } | null;
  }>(
    `query SellingPlan($handle: String!) {
      product(handle: $handle) {
        sellingPlanGroups(first: 5) { nodes { sellingPlans(first: 5) { nodes { id } } } }
      }
    }`,
    { handle },
    300,
  );
  return data.product?.sellingPlanGroups.nodes.flatMap(g => g.sellingPlans.nodes)[0]?.id ?? null;
}

/**
 * Live quarterly price for Mully Reserve (the member subscription line used
 * by createMembershipCheckout). Prefers the selling plan allocation price so
 * the homepage shows what checkout charges. Returns null on any failure so
 * callers hide the price rather than fall back to a hard-coded number.
 */
export async function getReserveQuarterlyPrice(
  merchandiseId: string,
  sellingPlanGid: string,
): Promise<string | null> {
  try {
    const data = await storefrontFetch<{
      node: {
        price?: { amount: string } | null;
        sellingPlanAllocations?: {
          nodes: Array<{ sellingPlan: { id: string }; priceAdjustments: Array<{ price: { amount: string } }> }>;
        };
      } | null;
    }>(
      `query ReservePrice($id: ID!) {
        node(id: $id) {
          ... on ProductVariant {
            price { amount }
            sellingPlanAllocations(first: 10) {
              nodes { sellingPlan { id } priceAdjustments { price { amount } } }
            }
          }
        }
      }`,
      { id: merchandiseId },
      3600,
    );
    const v = data.node;
    if (!v) return null;
    const plan = v.sellingPlanAllocations?.nodes.find((n) => n.sellingPlan.id === sellingPlanGid);
    return plan?.priceAdjustments[0]?.price.amount ?? v.price?.amount ?? null;
  } catch (err) {
    console.error("[shopify] getReserveQuarterlyPrice failed", err);
    return null;
  }
}

// ─── Cart mutations ───────────────────────────────────────────────────────────

export async function cartCreate(
  lines: CartLineInput[],
  buyerIdentity?: BuyerIdentityInput,
  attributes?: CartAttributeInput[]
): Promise<ShopifyCart> {
  const query = `
    mutation CartCreate($input: CartInput!) {
      cartCreate(input: $input) {
        cart { ${CART_FIELDS} }
        userErrors { field message }
      }
    }
  `;

  const data = await storefrontFetch<{
    cartCreate: {
      cart: RawCart | null;
      userErrors: Array<{ field: string[]; message: string }>;
    };
  }>(query, { input: { lines, buyerIdentity, attributes } });

  if (!data.cartCreate.cart) {
    throw new Error(
      `cartCreate failed: ${JSON.stringify(data.cartCreate.userErrors)}`
    );
  }

  await recordJourneyCart(data.cartCreate.cart.id);
  return mapCart(data.cartCreate.cart);
}

export async function cartAttributesUpdate(
  cartId: string,
  attributes: CartAttributeInput[]
): Promise<ShopifyCart> {
  const query = `
    mutation CartAttributesUpdate(
      $cartId: ID!
      $attributes: [AttributeInput!]!
    ) {
      cartAttributesUpdate(cartId: $cartId, attributes: $attributes) {
        cart { ${CART_FIELDS} }
        userErrors { field message }
      }
    }
  `;

  const data = await storefrontFetch<{
    cartAttributesUpdate: {
      cart: RawCart | null;
      userErrors: Array<{ field: string[]; message: string }>;
    };
  }>(query, { cartId, attributes });

  if (!data.cartAttributesUpdate.cart) {
    throw new Error(
      `cartAttributesUpdate failed: ${JSON.stringify(data.cartAttributesUpdate.userErrors)}`
    );
  }

  return mapCart(data.cartAttributesUpdate.cart);
}

export async function cartLinesAdd(
  cartId: string,
  lines: CartLineInput[]
): Promise<ShopifyCart> {
  const query = `
    mutation CartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) {
      cartLinesAdd(cartId: $cartId, lines: $lines) {
        cart { ${CART_FIELDS} }
        userErrors { field message }
      }
    }
  `;

  const data = await storefrontFetch<{
    cartLinesAdd: {
      cart: RawCart | null;
      userErrors: Array<{ field: string[]; message: string }>;
    };
  }>(query, { cartId, lines });

  if (!data.cartLinesAdd.cart) {
    throw new Error(
      `cartLinesAdd failed: ${JSON.stringify(data.cartLinesAdd.userErrors)}`
    );
  }

  return mapCart(data.cartLinesAdd.cart);
}

export async function cartLinesRemove(
  cartId: string,
  lineIds: string[]
): Promise<ShopifyCart> {
  const query = `
    mutation CartLinesRemove($cartId: ID!, $lineIds: [ID!]!) {
      cartLinesRemove(cartId: $cartId, lineIds: $lineIds) {
        cart { ${CART_FIELDS} }
        userErrors { field message }
      }
    }
  `;

  const data = await storefrontFetch<{
    cartLinesRemove: {
      cart: RawCart | null;
      userErrors: Array<{ field: string[]; message: string }>;
    };
  }>(query, { cartId, lineIds });

  if (!data.cartLinesRemove.cart) {
    throw new Error(
      `cartLinesRemove failed: ${JSON.stringify(data.cartLinesRemove.userErrors)}`
    );
  }

  return mapCart(data.cartLinesRemove.cart);
}

export async function cartLinesUpdate(
  cartId: string,
  lines: CartLineUpdateInput[]
): Promise<ShopifyCart> {
  const query = `
    mutation CartLinesUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
      cartLinesUpdate(cartId: $cartId, lines: $lines) {
        cart { ${CART_FIELDS} }
        userErrors { field message }
      }
    }
  `;

  const data = await storefrontFetch<{
    cartLinesUpdate: {
      cart: RawCart | null;
      userErrors: Array<{ field: string[]; message: string }>;
    };
  }>(query, { cartId, lines });

  if (!data.cartLinesUpdate.cart) {
    throw new Error(
      `cartLinesUpdate failed: ${JSON.stringify(data.cartLinesUpdate.userErrors)}`
    );
  }

  return mapCart(data.cartLinesUpdate.cart);
}

export async function updateCartBuyerIdentity(
  cartId: string,
  buyerIdentity: BuyerIdentityInput
): Promise<ShopifyCart> {
  const query = `
    mutation CartBuyerIdentityUpdate(
      $cartId: ID!
      $buyerIdentity: CartBuyerIdentityInput!
    ) {
      cartBuyerIdentityUpdate(cartId: $cartId, buyerIdentity: $buyerIdentity) {
        cart { ${CART_FIELDS} }
        userErrors { field message }
      }
    }
  `;

  const data = await storefrontFetch<{
    cartBuyerIdentityUpdate: {
      cart: RawCart | null;
      userErrors: Array<{ field: string[]; message: string }>;
    };
  }>(query, { cartId, buyerIdentity });

  if (!data.cartBuyerIdentityUpdate.cart) {
    throw new Error(
      `cartBuyerIdentityUpdate failed: ${JSON.stringify(data.cartBuyerIdentityUpdate.userErrors)}`
    );
  }

  return mapCart(data.cartBuyerIdentityUpdate.cart);
}

export async function cartDiscountCodesUpdate(
  cartId: string,
  discountCodes: string[]
): Promise<ShopifyCart> {
  const query = `
    mutation CartDiscountCodesUpdate($cartId: ID!, $discountCodes: [String!]!) {
      cartDiscountCodesUpdate(cartId: $cartId, discountCodes: $discountCodes) {
        cart { ${CART_FIELDS} }
        userErrors { field message }
      }
    }
  `;

  const data = await storefrontFetch<{
    cartDiscountCodesUpdate: {
      cart: RawCart | null;
      userErrors: Array<{ field: string[]; message: string }>;
    };
  }>(query, { cartId, discountCodes });

  if (!data.cartDiscountCodesUpdate.cart) {
    throw new Error(
      `cartDiscountCodesUpdate failed: ${JSON.stringify(data.cartDiscountCodesUpdate.userErrors)}`
    );
  }

  return mapCart(data.cartDiscountCodesUpdate.cart);
}

export async function getCart(cartId: string): Promise<ShopifyCart | null> {
  const query = `
    query GetCart($cartId: ID!) {
      cart(id: $cartId) { ${CART_FIELDS} }
    }
  `;

  const data = await storefrontFetch<{ cart: RawCart | null }>(query, {
    cartId,
  });

  return data.cart ? mapCart(data.cart) : null;
}
