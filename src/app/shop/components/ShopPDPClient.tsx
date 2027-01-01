"use client";

import { MullyboxNudge } from "../../components/MullyboxPromo";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { ShopifyProduct } from "@/lib/shopify";
import { trackEvent } from "@/lib/tracking";
import { useMembership } from "../../context/MembershipContext";
import {
  getPdpInitialSelection,
  SIZE_OPTION_PATTERN,
  resolveVariantBySelection,
  applyVariantSelection,
  getDefaultProductVariant,
  hasVariantChoices,
  getProductVariants,
  type ProductVariantSelection,
} from "@/lib/productVariants";
import { orderProductImagesBySelection } from "@/lib/shopDisplay";
import { shopProductPhoto } from "@/lib/shopProductPhotos";
import { money, variantLabel } from "@/lib/shopOutfit";
import { PdpGallery } from "./pdp/PdpGallery";
import { PdpLightbox } from "./pdp/PdpLightbox";
import { ShopProductCard } from "./ShopProductCard";
import { getSizeGuide } from "@/lib/sizeCharts";
import { SizeFitChart } from "./SizeFitChart";
import { BreadcrumbTrail } from "./pdp/BreadcrumbTrail";
import { categoryPathForProductType } from "@/lib/shopCategoryPages";
import { ProofChip } from "./pdp/ProofChip";
import { PromoPill } from "./pdp/PromoPill";
import { PdpVariantGrid } from "./pdp/PdpVariantGrid";
import { EstShipDate } from "./EstShipDate";
import { BuyBoxAction } from "./pdp/BuyBoxAction";
import { PdpAccordion } from "./pdp/PdpAccordion";
import { WaysToWear } from "./pdp/WaysToWear";
import { CompleteTheLook } from "./pdp/CompleteTheLook";
import { useCompleteLookVariant } from "./useCompleteLookVariant";
import type { CompleteLookVariant, LookItem } from "@/lib/pdpCompleteLook";

interface ShopPDPClientProps {
  product: ShopifyProduct;
  initialSelection: ProductVariantSelection;
  accent: string;
  relatedProducts?: ShopifyProduct[];
  /** Live data for the `pdp_complete_look` test arm (test vests only). */
  completeLook?: { pairing: Array<LookItem | null>; fallbacks: LookItem[] } | null;
  /** QA-forced arm rendered on the server (non-production only). */
  forcedCompleteLookVariant?: CompleteLookVariant | null;
}

/**
 * Huckberry-anatomy PDP.
 *
 * Layout, top → bottom:
 *   1. Breadcrumb funnel (Shop / Category / Subcategory)
 *   2. Two-column grid:
 *        LEFT  → gallery
 *        RIGHT → buy box:
 *                brand · title + price
 *                rating chip + optional bestseller badge
 *                Buy 2 Save 15% promo pill
 *                editorial hook
 *                color swatches (always shown, even 1 color)
 *                fit tile grid + size chip grid + inseam chip grid (all visible
 *                even when a variant is OOS)
 *                Add-to-cart OR Pre-order button with tiny notify-me chip
 *                trust strip
 *   3. Editorial deep-copy band + detail image collage
 *   4. Structured accordion (Features · Fit & Sizing · Materials · About brand)
 *   5. Ways to Wear It (outfit cards → new-tab product drawer)
 *   6. More from Brand + You may also like rails
 */
export function ShopPDPClient({
  product,
  initialSelection,
  accent,
  relatedProducts = [],
  completeLook = null,
  forcedCompleteLookVariant = null,
}: ShopPDPClientProps) {
  const { addItemsToCart, hasShopDiscount, memberPrice } = useMembership();
  // Evaluated on the first shop PDP view, sticky per anonymous_id.
  const completeLookVariant = useCompleteLookVariant(true, forcedCompleteLookVariant);
  const [selection, setSelection] = useState<ProductVariantSelection>(() =>
    getPdpInitialSelection(product, initialSelection)
  );
  const [added, setAdded] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState("");
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  // Lightbox over orderedImages; null when closed.
  const [zoomIndex, setZoomIndex] = useState<number | null>(null);
  const gallerySwipeTracked = useRef(false);

  const selectedVariant = useMemo(
    () => {
      const candidate = resolveVariantBySelection(product, selection);
      return candidate?.selectedOptions.every(o => selection[o.name] === o.value) ? candidate : null;
    },
    [product, selection]
  );

  const orderedImages = useMemo(
    () => {
      const images = Object.keys(selection).length > 0
        ? orderProductImagesBySelection(product, selection)
        : product.images;
      // Only normalize the original primary photo. Never substitute the
      // wrong color for a selected variant's image.
      return images.map(image => image === product.images[0] ? shopProductPhoto(product) : image);
    },
    [product, selection]
  );

  const colorOption = product.options?.find((o) => /^colou?r$/i.test(o.name));
  const galleryKey = colorOption
    ? selection[colorOption.name] ?? "default"
    : "default";

  const displayVariant = selectedVariant ?? getDefaultProductVariant(product);
  const retailPrice = displayVariant?.price ?? product.price;
  const price = hasShopDiscount ? memberPrice(retailPrice) : retailPrice;
  const showStrikethrough =
    typeof retailPrice === "number" && retailPrice > price;

  const editorialHeadline = product.editorialHeadline || product.whyWeLikeIt;
  const editorialBody = product.editorialBody || product.description;
  const detailImages = orderedImages.slice(1, 5);

  function openZoom(index: number) {
    setZoomIndex(index);
    void trackEvent("pdp_image_zoom", { properties: { product_slug: product.slug, index } });
  }
  // Once per PDP view, on the first swipe of the mobile gallery.
  function trackGallerySwipe(index: number) {
    if (gallerySwipeTracked.current) return;
    gallerySwipeTracked.current = true;
    void trackEvent("pdp_gallery_swipe", { properties: { product_slug: product.slug, index } });
  }

  const sizeGuide = getSizeGuide(product.slug);
  const productHasVariantChoices = hasVariantChoices(product);
  const allVariantsSoldOut =
    getProductVariants(product).every((v) => v.availableForSale === false);
  const currentVariantUnavailable = displayVariant?.availableForSale === false;
  const unavailable = !selectedVariant || allVariantsSoldOut || currentVariantUnavailable;
  // Size is never preselected; the CTA asks for it instead of reading "Unavailable".
  const missingChoice = selectedVariant || allVariantsSoldOut ? undefined
    : (product.options ?? []).find((o) => SIZE_OPTION_PATTERN.test(o.name) && o.values.length > 1 && !selection[o.name])?.name;
  const sizeKey = Object.keys(selection).find((k) => /^size$/i.test(k));
  const sizeSelected = sizeKey ? selection[sizeKey] : undefined;

  const sameBrandProducts = relatedProducts
    .filter((p) => p.brand === product.brand && p.slug !== product.slug)
    .slice(0, 8);
  const otherProducts = relatedProducts
    .filter((p) => p.brand !== product.brand && p.slug !== product.slug)
    .slice(0, 8);

  const viewedRef = useRef(false);
  useEffect(() => {
    if (viewedRef.current) return;
    viewedRef.current = true;
    // A ?variant= link (catalog ads, swatches) opens with that variant
    // selected; report it so Meta ViewContent matches the advertised item.
    const urlVariant =
      Object.keys(initialSelection).length > 0 ? selectedVariant : null;
    trackEvent("proshop_product_viewed", {
      properties: {
        product_slug: product.slug,
        variant_id: urlVariant?.id ?? product.variantId,
        name: product.name,
        brand: product.brand,
        collection: product.collection,
        source: "shop_pdp_v4",
        price: urlVariant?.price ?? product.price,
        reserve_price: product.reservePrice,
        image_url: product.images?.[0],
      },
    });
    // First render only (viewedRef guards repeats).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product]);

  const handleAdd = async () => {
    const variant = selectedVariant;
    if (!variant?.availableForSale || adding) return;
    setAdding(true); setAddError("");
    try {
    await addItemsToCart([{
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      price: variant?.price ?? product.price,
      retailPrice: variant?.reservePrice ?? product.reservePrice,
      variantId: variant?.id ?? product.variantId,
      image: orderedImages?.[0],
      variantTitle: variantLabel(variant),
    }]); // The automatic shop offer is calculated by Shopify.
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
    } catch {
      setAddError("Could not add this option. Please try again.");
    } finally { setAdding(false); }
  };

  // Merge current product into the catalog used by Ways to Wear so its own
  // handle resolves for the drawer preview.
  const outfitsCatalog = [product, ...relatedProducts.filter((p) => p.slug !== product.slug)];

  return (
    <div className="mx-auto max-w-7xl">
      {sizeChartOpen && sizeGuide && (
        <SizeFitChart
          guide={sizeGuide}
          productName={product.name}
          onClose={() => setSizeChartOpen(false)}
        />
      )}

      {/* Breadcrumb */}
      <div className="mb-6">
        <BreadcrumbTrail
          productType={product.collection}
          subcategory={product.subcategory}
          brand={product.brand}
        />
      </div>

      {/* Top: gallery + buy box */}
      <div className="grid grid-cols-1 gap-10 md:grid-cols-2 md:gap-14 lg:gap-20">
        <div className="min-w-0">
          <PdpGallery
            key={galleryKey}
            images={orderedImages}
            name={product.name}
            onOpen={openZoom}
            onFirstSwipe={trackGallerySwipe}
          />
        </div>

        <div className="flex min-w-0 flex-col">
          <span className="mb-3 inline-flex w-fit text-[11px] font-mono uppercase tracking-[0.24em] text-charcoal/60">
            {product.brand}
          </span>

          <div className="flex items-baseline justify-between gap-4">
            <h1 className="font-serif text-3xl leading-tight tracking-tight text-charcoal md:text-4xl">
              {product.name}
            </h1>
            <div className="flex items-baseline gap-2 whitespace-nowrap">
              {showStrikethrough && (
                <span className="text-sm text-charcoal/40 line-through">
                  ${retailPrice!.toFixed(0)}
                </span>
              )}
              <span className="font-serif text-2xl text-charcoal">
                {money(price)}
              </span>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <ProofChip
              rating={product.rating}
              reviewCount={product.reviewCount}
              reviewsUrl={product.reviewsUrl}
              badge={product.badge}
            />
            <PromoPill />
          </div>

          {editorialHeadline && (
            <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-charcoal/70">
              {editorialHeadline}
            </p>
          )}

          <div className="my-8 border-t border-dashed border-charcoal/15" />

          {/* Variant grid — always show, even if OOS or single color.
              data-purchase-intent: picking a size holds the signup popup. */}
          <div className="mb-6" data-purchase-intent>
            {sizeGuide && (
              <div className="mb-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSizeChartOpen(true)}
                  className="text-[10px] font-mono uppercase tracking-[0.18em] text-charcoal/60 underline underline-offset-4 hover:text-charcoal"
                >
                  Size &amp; fit
                </button>
              </div>
            )}
            {productHasVariantChoices ? (
              <div id="pdp-options">
              <PdpVariantGrid
                product={product}
                selection={selection}
                onChange={(name, value) =>
                  setSelection((current) => applyVariantSelection(product, current, name, value))
                }
                singleColorFallback="Standard"
              />
              </div>
            ) : sizeGuide ? (
              // Fallback: product should carry sizes but variants aren't wired.
              <div className="space-y-6">
                <div>
                  <p className="mb-3 text-[10px] font-mono uppercase tracking-[0.22em] text-charcoal/50">
                    Color
                  </p>
                  <button
                    type="button"
                    disabled
                    aria-label="Standard color"
                    className="h-10 w-10 rounded-full border border-charcoal/15 opacity-70"
                    style={{ backgroundColor: "#c4c4c4" }}
                  />
                </div>
                <div>
                  <p className="mb-3 text-[10px] font-mono uppercase tracking-[0.22em] text-charcoal/50">
                    Size
                  </p>
                  <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                    {sizeGuide.chart.rows.map((row) => (
                      <span
                        key={row.size}
                        className="flex h-11 cursor-not-allowed items-center justify-center rounded-sm border border-charcoal/10 bg-cream text-[13px] text-charcoal/30"
                      >
                        {row.size}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              // No sizes and no variant choices — still show a single color swatch.
              <div>
                <p className="mb-3 text-[10px] font-mono uppercase tracking-[0.22em] text-charcoal/50">
                  Color
                </p>
                <button
                  type="button"
                  disabled
                  aria-label="Standard color"
                  className="h-10 w-10 rounded-full border border-charcoal/15 opacity-70"
                  style={{ backgroundColor: "#c4c4c4" }}
                />
              </div>
            )}
          </div>

          <div data-purchase-intent>
          <BuyBoxAction
            onAddToCart={handleAdd}
            added={added}
            isUnavailable={unavailable && !missingChoice}
            missingChoice={missingChoice}
            onRequestChoice={() => {
              const grid = document.getElementById("pdp-options");
              grid?.scrollIntoView({ block: "center", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? "auto" : "smooth" });
              const group = Array.from(grid?.querySelectorAll<HTMLElement>("[data-option-group]") ?? []).find((el) => el.dataset.optionGroup === missingChoice);
              (group?.querySelector<HTMLButtonElement>("button:not(:disabled)") ?? grid?.querySelector<HTMLButtonElement>("button:not(:disabled)"))?.focus({ preventScroll: true });
            }}
            isPreorder={selectedVariant?.currentlyNotInStock}
            busy={adding}
            preOrderEtaWeeks={product.preOrderEtaWeeks}
            accent={accent}
            productSlug={product.slug}
            productName={product.name}
            variantId={displayVariant?.id}
            selectedSize={sizeSelected}
          />
          </div>
          {addError && <p role="alert" className="mt-3 text-sm text-charcoal">{addError}</p>}
          {completeLookVariant === "test" && completeLook && (
            <CompleteTheLook
              pdpHandle={product.slug}
              pairing={completeLook.pairing}
              fallbacks={completeLook.fallbacks}
              vestBogoEligible={(product.tags ?? []).includes("shop")}
              vestSize={sizeSelected}
              variant={completeLookVariant}
            />
          )}
          {!sizeGuide && product.sizing && <p className="mt-4 text-sm text-charcoal/70">{product.sizing}</p>}

          {/* Trust strip */}
          <div className="mt-6 grid grid-cols-3 gap-0 border border-charcoal/10 bg-cream/50 text-center">
            {[
              selectedVariant?.currentlyNotInStock && !unavailable
                ? { k: "Restocking", v: <>Est. ships <EstShipDate weeks={product.preOrderEtaWeeks} /></> }
                : { k: "Mully Fulfillment", v: "Shipping at checkout" },
              { k: "Easy Returns", v: "30 days from delivery for store credit, less $15 shipping" },
              { k: "Questions", v: "info@mymully.com" },
            ].map((item, i) => (
              <div
                key={item.k}
                className={`px-3 py-3 ${i > 0 ? "border-l border-charcoal/10" : ""}`}
              >
                <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-charcoal">
                  {item.k}
                </div>
                <div className="mt-0.5 text-[10px] text-charcoal/50">
                  {item.v}
                </div>
              </div>
            ))}
          </div>

          {/* Accordion sits right below the buy box on the right column. */}
          <PdpAccordion
            product={product}
            sizeGuide={sizeGuide}
            onOpenSizeChart={() => setSizeChartOpen(true)}
          />

          {/* Quiet Mullybox 2.0 nudge, below the accordion and away from add to bag. */}
          <MullyboxNudge placement="pdp" className="mt-8" />
        </div>
      </div>

      {/* Editorial deep-copy band */}
      {(editorialBody || detailImages.length > 0) && (
        <section className="mt-20 grid gap-12 md:grid-cols-2 md:gap-16">
          {editorialBody && (
            <div>
              <div
                className="text-[10px] font-mono uppercase tracking-[0.28em]"
                style={{ color: accent }}
              >
                The Details
              </div>
              <h2 className="mt-3 font-serif text-3xl leading-[1.15] tracking-tight text-charcoal md:text-4xl">
                Why the {product.name.split(" ").slice(-2).join(" ")} matters.
              </h2>
              <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-charcoal/75">
                {editorialBody.split(/\n\n+/).map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
              <p className="mt-8 text-[10px] font-mono uppercase tracking-[0.24em] text-charcoal/40">
                More from{" "}
                <Link
                  href={categoryPathForProductType(product.collection) ?? `/shop/collection/shop-all`}
                  className="underline underline-offset-4 hover:text-charcoal"
                >
                  {categoryPathForProductType(product.collection) ? product.collection : "Shop All"}
                </Link>
              </p>
            </div>
          )}
          {detailImages.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {detailImages.map((src, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => openZoom(i + 1)}
                  aria-label={`Enlarge ${product.name} detail ${i + 1}`}
                  className="relative aspect-square cursor-zoom-in overflow-hidden bg-cream"
                >
                  <Image
                    src={src}
                    alt={`${product.name} detail ${i + 1}`}
                    fill
                    sizes="(max-width: 768px) 50vw, 25vw"
                    className="object-contain p-4"
                  />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Ways to Wear It */}
      <WaysToWear currentProduct={product} catalog={outfitsCatalog} />

      {/* Related products */}
      {sameBrandProducts.length > 0 && (
        <section className="mt-20">
          <div className="mb-8 flex items-end justify-between">
            <h2 className="font-serif text-2xl tracking-tight text-charcoal md:text-3xl">
              More from {product.brand}
            </h2>
            <Link
              href="/shop/collection/shop-all"
              className="text-[10px] font-mono uppercase tracking-[0.24em] text-charcoal/50 hover:text-charcoal"
            >
              View all
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            {sameBrandProducts.slice(0, 4).map((p) => (
              <ShopProductCard key={p.slug} product={p} accent={accent} />
            ))}
          </div>
        </section>
      )}

      {otherProducts.length > 0 && (
        <section className="mt-20 mb-8">
          <div className="mb-8 flex items-end justify-between">
            <h2 className="font-serif text-2xl tracking-tight text-charcoal md:text-3xl">
              You may also like
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            {otherProducts.slice(0, 4).map((p) => (
              <ShopProductCard key={p.slug} product={p} accent={accent} />
            ))}
          </div>
        </section>
      )}

      {zoomIndex !== null && (
        <PdpLightbox
          images={orderedImages}
          name={product.name}
          startIndex={Math.min(zoomIndex, orderedImages.length - 1)}
          onClose={() => setZoomIndex(null)}
        />
      )}
    </div>
  );
}
