import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import {
  getCollectionProducts,
  getProductByHandle,
  mergeCollectionProductsBySlug,
  PRIVATE_RELEASES_COLLECTION_HANDLE,
  PRO_SHOP_COLLECTION_HANDLE,
} from "@/lib/shopify";
import { ShopPDPClient } from "../components/ShopPDPClient";
import { ShopPageShell } from "../components/ShopPageShell";
import { ScrollToTop } from "../components/ScrollToTop";
import { getSeasonalTheme } from "../seasonalTheme";
import { getVariantById, getVariantSelection, withoutSizeOptions } from "@/lib/productVariants";
import { MysteryBundleClient } from "../components/MysteryBundleClient";
import { canonical } from "@/lib/seo";
import { productJsonLd } from "@/lib/productJsonLd";
import { productMetaTags, productOpenGraph, productOpenGraphMetadata } from "@/lib/productOpenGraph";
import { serializeJsonLd } from "@/lib/safeJsonLd";
import { isCompleteLookProduct, parseCompleteLookVariant, PDP_COMPLETE_LOOK_QUERY } from "@/lib/pdpCompleteLook";
import { loadCompleteLook } from "@/lib/pdpCompleteLookServer";

export const revalidate = 3600;

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ variant?: string; pick?: string; [PDP_COMPLETE_LOOK_QUERY]?: string }>;
}

export async function generateStaticParams() {
  try {
    const [proShop, privateReleases] = await Promise.allSettled([
      getCollectionProducts(PRO_SHOP_COLLECTION_HANDLE),
      getCollectionProducts(PRIVATE_RELEASES_COLLECTION_HANDLE),
    ]);

    const successfulCollections: Array<{
      handle: string;
      products: Awaited<ReturnType<typeof getCollectionProducts>>;
    }> = [];

    if (proShop.status === "fulfilled") {
      successfulCollections.push({
        handle: PRO_SHOP_COLLECTION_HANDLE,
        products: proShop.value,
      });
    }

    if (privateReleases.status === "fulfilled") {
      successfulCollections.push({
        handle: PRIVATE_RELEASES_COLLECTION_HANDLE,
        products: privateReleases.value,
      });
    }

    return mergeCollectionProductsBySlug(successfulCollections).map((p) => ({
      slug: p.slug,
    }));
  } catch {
    return [];
  }
}

/** B2B or otherwise non-public PDP handles: reachable by link, never indexed. */
const NOINDEX_PDP_HANDLES = new Set(["mully-starter-kit-quarterly"]);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const robots = NOINDEX_PDP_HANDLES.has(slug)
    ? { robots: { index: false, follow: false } }
    : {};
  try {
    const product = await getProductByHandle(slug);
    if (!product) return robots;
    return {
      title: `${product.name} | ${product.brand} | Mully Shop`,
      description: product.description,
      alternates: canonical(`/shop/${slug}`),
      ...productOpenGraphMetadata(productOpenGraph(product)),
      ...robots,
    };
  } catch {
    return robots;
  }
}

export default async function ProductPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const query = await searchParams;
  const requestedVariantId = query.variant;

  let product;
  try {
    product = await getProductByHandle(slug);
  } catch (err) {
    console.error("[ProductPage] Shopify fetch failed:", err);
    notFound();
  }
  // Retired or unlisted product: send old links to the shop, not a 404.
  // Only when Shopify answers with no product; a fetch error still 404s.
  if (!product) permanentRedirect("/shop");

  const preferredVariant = requestedVariantId
    ? getVariantById(product, requestedVariantId)
    : null;
  // Card links name a colorway's variant so the gallery opens on that color.
  // `pick=color` says only the color was chosen: leave size for the shopper.
  const variantSelection = getVariantSelection(preferredVariant);
  const initialSelection = query.pick === "color" ? withoutSizeOptions(variantSelection) : variantSelection;
  // A final-sale assortment needs its own focused terms, not the standard
  // apparel template's free-returns strip, color picker or outfit upsells.
  if (product.slug === "mystery-bundle-closeout") {
    const mysteryVariant = product.variants.find(variant =>
      variant.id === requestedVariantId || variant.id.split("/").pop() === requestedVariantId
    );
    return (
      <>
        {productMetaTags(productOpenGraph(product)).map((t) => (
          <meta key={t.property} property={t.property} content={t.content} />
        ))}
        <MysteryBundleClient product={product} initialVariantId={mysteryVariant?.id} />
      </>
    );
  }
  const theme = getSeasonalTheme();

  // Related products for the "More from Brand" and "You may also like" rails.
  let related: Awaited<ReturnType<typeof getCollectionProducts>> = [];
  try {
    // Keep recommendations inside the current shop assortment. Unrelated
    // Reserve/private-release inventory remains untouched in Shopify.
    related = await getCollectionProducts("shop-all");
  } catch (err) {
    console.error("[ProductPage] related fetch failed:", err);
  }

  // pdp_complete_look test: live pairing + fallback items for the 3 vests.
  let completeLook: Awaited<ReturnType<typeof loadCompleteLook>> = null;
  if (isCompleteLookProduct(product.slug)) {
    try {
      completeLook = await loadCompleteLook(product.slug);
    } catch (err) {
      console.error("[ProductPage] complete-look fetch failed:", err);
    }
  }
  // QA: render a forced arm on the server outside production only, so the
  // preview shows the arm before (and without) hydration.
  const forcedCompleteLookVariant = process.env.VERCEL_ENV === "production"
    ? null
    : parseCompleteLookVariant(query[PDP_COMPLETE_LOOK_QUERY]);

  return (
    <ShopPageShell className="shop-pdp">
      <ScrollToTop />
      {/* Rich Pin product tags. React hoists these <meta> tags into <head>. */}
      {productMetaTags(productOpenGraph(product)).map((t) => (
        <meta key={t.property} property={t.property} content={t.content} />
      ))}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(productJsonLd(product)) }} />

      <main className="shop-main pb-24">
        {/* Product detail (breadcrumb is rendered inside ShopPDPClient) */}
        <section className="px-6 py-8 md:px-12 md:py-12">
          <div className="mx-auto max-w-7xl">
            <ShopPDPClient
              product={product}
              initialSelection={initialSelection}
              accent={theme.accent}
              relatedProducts={related}
              completeLook={completeLook}
              forcedCompleteLookVariant={forcedCompleteLookVariant}
            />
          </div>
        </section>
      </main>

    </ShopPageShell>
  );
}
