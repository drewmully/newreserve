"use client";

/**
 * PostHog events for /guides pages, following the BlogCommerceClient pattern:
 * posthog-js with sendBeacon, best effort, never blocking render. The page
 * itself is server HTML; this wrapper only listens.
 *
 * - wear_guide_view: once on load.
 * - wear_guide_cta_click: any element marked data-wear-cta="<placement>".
 * - wear_outfit_product_click: any link inside data-wear-product.
 */
import { useEffect, type ReactNode } from "react";
import posthog from "posthog-js";
import { referrerClass, type GuideKind } from "@/lib/wearGuides";

function capture(event: string, props: Record<string, unknown>) {
  try {
    if (posthog.__loaded) posthog.capture(event, props, { transport: "sendBeacon" });
  } catch {
    // Tracking must never break the page.
  }
}

export function WearGuideTracker({
  slug,
  pageType,
  checkedOn,
  productsShown,
  children,
}: {
  slug: string;
  pageType: GuideKind | "hub";
  checkedOn?: string;
  productsShown: number;
  children: ReactNode;
}) {
  useEffect(() => {
    let utm: string | null = null;
    try { utm = new URLSearchParams(window.location.search).get("utm_source"); } catch { /* ignore */ }
    capture("wear_guide_view", {
      slug,
      page_type: pageType,
      ...(checkedOn ? { checked_on: checkedOn } : {}),
      products_shown: productsShown,
      referrer_class: referrerClass(document.referrer, utm, window.location.hostname),
    });
  }, [slug, pageType, checkedOn, productsShown]);

  const onClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const a = target.closest("a");
    if (!a) return;
    const cta = a.closest<HTMLElement>("[data-wear-cta]");
    if (cta) {
      capture("wear_guide_cta_click", { placement: cta.dataset.wearCta, page_type: pageType, slug });
      return;
    }
    const product = a.closest<HTMLElement>("[data-wear-product]");
    if (product) {
      capture("wear_outfit_product_click", {
        slug,
        page_type: pageType,
        product_handle: product.dataset.wearProduct,
        slot: product.dataset.wearSlot,
        position: Number(product.dataset.wearPosition) || undefined,
      });
    }
  };

  return <div onClickCapture={onClickCapture}>{children}</div>;
}
