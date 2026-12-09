"use client";
/* eslint-disable @next/next/no-img-element */
/* eslint-disable @next/next/no-html-link-for-pages */
/**
 * Sitewide Mullybox 2.0 entry points (Drew, 2026-12-08): nav link, mobile
 * menu card and a quiet nudge for PDPs and Journal posts.
 *
 * /mullybox is rewritten to the Mullybox app (next.config.ts), so links are
 * plain <a> tags, not next/link. Every click fires mullybox_promo_click with
 * the placement so PostHog can rank placements.
 *
 * Prize photos and pool notes live in src/lib/mullyboxPromo.ts.
 */
import { trackEvent } from "@/lib/tracking";
import { MULLYBOX_HREF, MULLYBOX_PRIZES } from "@/lib/mullyboxPromo";


export function trackMullyboxClick(placement: string) {
  void trackEvent("mullybox_promo_click", { properties: { placement, href: MULLYBOX_HREF } });
}

/** Desktop nav item: label plus a small "New" tag. */
export function MullyboxNavLink({ className = "" }: { className?: string }) {
  return (
    <a href={MULLYBOX_HREF} onClick={() => trackMullyboxClick("nav_desktop")} className={`inline-flex min-h-11 items-center gap-1.5 ${className}`}>
      Mullybox 2.0
      <span className="rounded-sm bg-[#16112b] px-1.5 py-[3px] text-[9px] font-bold leading-none tracking-[.08em] text-[#ecc767]">NEW</span>
    </a>
  );
}

/** Mobile menu row: a small dark card so it reads as new without shouting. */
export function MullyboxMenuCard() {
  return (
    <a
      href={MULLYBOX_HREF}
      onClick={() => trackMullyboxClick("nav_mobile")}
      className="my-3 flex items-center gap-3 rounded-md bg-[#16112b] px-3 py-3 text-[#f5f1e8] no-underline"
    >
      <span className="flex shrink-0 -space-x-3" aria-hidden="true">
        {MULLYBOX_PRIZES.map(p => <img key={p.src} src={p.src} alt="" width={36} height={36} loading="lazy" className="h-9 w-9 rounded border-2 border-[#16112b] bg-white object-cover" />)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-bold uppercase tracking-[.18em] text-[#22e1d0]">New</span>
        <span className="block text-[15px] font-semibold leading-tight">Mullybox 2.0</span>
      </span>
      <span aria-hidden="true" className="text-[#ecc767]">&rarr;</span>
    </a>
  );
}

/**
 * Quiet nudge for PDPs and Journal posts: one line, three small prize
 * photos, a text link. Sits below the main content, never near add to bag.
 */
export function MullyboxNudge({ placement, className = "" }: { placement: "pdp" | "blog"; className?: string }) {
  return (
    <a
      href={MULLYBOX_HREF}
      onClick={() => trackMullyboxClick(placement)}
      data-testid={`mullybox-nudge-${placement}`}
      className={`not-prose group flex items-center gap-4 rounded-md border border-charcoal/10 bg-white px-4 py-4 text-charcoal no-underline transition hover:border-charcoal/30 md:px-5 ${className}`}
    >
      <span className="flex shrink-0 -space-x-4 md:-space-x-3" aria-hidden="true">
        {MULLYBOX_PRIZES.map(p => <img key={p.src} src={p.src} alt="" width={56} height={56} loading="lazy" className="h-10 w-10 rounded-md border-2 border-white bg-white object-cover shadow-sm md:h-14 md:w-14" />)}
      </span>
      <span className="min-w-0 flex-1 font-sans">
        <span className="block text-[10px] font-semibold uppercase tracking-[.2em] text-charcoal/55">New from Mully</span>
        <span className="mt-1 block text-[15px] font-semibold leading-snug md:text-base">Mullybox 2.0. The mystery is back.</span>
        <span className="mt-0.5 block text-[13px] leading-snug text-charcoal/65">Open a box live on your phone. Watches, bags and more.</span>
      </span>
      <span aria-hidden="true" className="shrink-0 text-sm font-semibold text-charcoal/70 group-hover:text-charcoal group-hover:underline"><span className="hidden sm:inline">See it </span>&rarr;</span>
    </a>
  );
}
