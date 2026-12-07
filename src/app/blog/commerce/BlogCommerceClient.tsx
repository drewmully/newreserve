"use client";

/**
 * Client side of blog commerce: records `blog_cta_viewed` (once, at 50%
 * visible) and `blog_cta_clicked` for the server-rendered commerce blocks.
 * Reuses the posthog-js instance initialised in src/instrumentation-client.ts.
 *
 * The blocks are the default for every reader and render on the server, so
 * crawlers and no-JS visitors see them too. Tracking is best effort: if
 * PostHog is missing or blocked, nothing is sent and the page is unchanged.
 */
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import posthog from "posthog-js";
import {
  BLOG_COMMERCE_VARIANT,
  type BlogCommerceBlock,
  type BlogCommerceTemplate,
} from "@/lib/blogCommerce";

interface State {
  slug: string;
  template: BlogCommerceTemplate;
  /** True while the gift lead replaces the page's own money page (sent as `gift_lead`). */
  giftLead: boolean;
}

const Ctx = createContext<State | null>(null);

function capture(event: string, props: Record<string, unknown>) {
  try {
    if (posthog.__loaded) posthog.capture(event, props, { transport: "sendBeacon" });
  } catch {
    // Tracking must never break the page.
  }
}

export function BlogCommerceProvider({
  slug,
  template,
  giftLead = false,
  children,
}: {
  slug: string;
  template: BlogCommerceTemplate;
  giftLead?: boolean;
  children: ReactNode;
}) {
  return <Ctx.Provider value={{ slug, template, giftLead }}>{children}</Ctx.Provider>;
}

// /shop/<x> routes that are category or gift pages, not product handles.
const SHOP_PAGES = new Set(["collection", "gifts", "vests", "quarter-zips", "new-arrivals"]);

function shopHandle(path: string): string | undefined {
  const m = path.match(/^\/shop\/([a-z0-9][a-z0-9-]*)$/);
  return m && !SHOP_PAGES.has(m[1]) ? m[1] : undefined;
}

/**
 * Same event shape as BlogCommerceSlot, for blocks that cannot use the
 * slot's IntersectionObserver (the fixed sticky mobile bar reports its own
 * "viewed" when it first slides in).
 */
export function useBlogCtaTracking(block: BlogCommerceBlock, placement: string, targetPath: string) {
  const ctx = useContext(Ctx);
  const base = {
    slug: ctx?.slug ?? "", variant: BLOG_COMMERCE_VARIANT, template: ctx?.template ?? "blog", block,
    target_path: targetPath, gift_lead: ctx?.giftLead ?? false, placement,
  };
  return {
    viewed: () => capture("blog_cta_viewed", base),
    clicked: () => capture("blog_cta_clicked", base),
  };
}

/** Wraps one commerce block and tracks its views and clicks. */
export function BlogCommerceSlot({
  block,
  targetPath,
  productHandles,
  placement,
  className,
  children,
}: {
  block: BlogCommerceBlock;
  targetPath: string;
  productHandles?: string[];
  /** Where a repeated block sits on the page (e.g. "inline" or "end"). */
  placement?: string;
  className?: string;
  children: ReactNode;
}) {
  const ctx = useContext(Ctx);
  const ref = useRef<HTMLDivElement>(null);
  const slug = ctx?.slug ?? "";
  const template = ctx?.template ?? "blog";
  const giftLead = ctx?.giftLead ?? false;
  const handlesKey = productHandles?.join(",") ?? "";

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      capture("blog_cta_viewed", {
        slug, variant: BLOG_COMMERCE_VARIANT, template, block,
        target_path: targetPath,
        gift_lead: giftLead,
        ...(placement ? { placement } : {}),
        ...(handlesKey ? { product_handles: handlesKey.split(",") } : {}),
      });
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [slug, template, block, targetPath, handlesKey, placement, giftLead]);

  const onClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    const a = (e.target as HTMLElement).closest("a");
    if (!a) return;
    let path = targetPath;
    try { path = new URL(a.href, window.location.href).pathname; } catch { /* keep default */ }
    const handle = shopHandle(path);
    capture("blog_cta_clicked", {
      slug, variant: BLOG_COMMERCE_VARIANT, template, block,
      target_path: path,
      gift_lead: giftLead,
      ...(placement ? { placement } : {}),
      ...(handle ? { product_handle: handle } : {}),
    });
  };

  return (
    <div ref={ref} className={className} data-bc-block={block} data-bc-placement={placement} onClickCapture={onClickCapture}>
      {children}
    </div>
  );
}
