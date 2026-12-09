"use client";
/* eslint-disable @next/next/no-img-element */
/* eslint-disable @next/next/no-html-link-for-pages */
/**
 * Mullybox 2.0 hero on "/" and "/shop" (MULLYBOX_HERO_ACTIVE in
 * src/lib/homeHero.ts). Drew, 2026-12-08: lead with Mullybox 2.0 and keep
 * Gift a Season as the gift alternative. Same two-card shell as the
 * holiday heroes (.hbf), Mullybox first.
 *
 * Prize photos are live prize-pool items (src/lib/mullyboxPromo.ts). Gift
 * prices and savings come from live Shopify prices or are left out.
 */
import type { MouseEvent } from "react";
import { trackEvent } from "@/lib/tracking";
import { MULLYBOX_HREF, MULLYBOX_PRIZES } from "@/lib/mullyboxPromo";
import { GIFT_TIERS } from "../shopCollections";
import "./home-bf-hero.css";
import "./home-gift-hero.css";

export function HomeMbHero({ page, giftFrom, giftSavings, showGiftTiers, backgroundDesktop, backgroundMobile }: {
  page: "home" | "shop";
  /** Lowest live Gift a Season price, formatted, or null. */
  giftFrom: string | null;
  /** Largest live multi-season saving, formatted, or null. */
  giftSavings: string | null;
  /** Gift guide price links, only before the Christmas order-by date. */
  showGiftTiers: boolean;
  backgroundDesktop: string;
  backgroundMobile: string;
}) {
  const onClick = (e: MouseEvent<HTMLElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-hero-cta]");
    if (!el) return;
    const cta = el.dataset.heroCta;
    void trackEvent("hero_cta_click", { properties: { cta, href: el.getAttribute("href"), variant: "mullybox_2026", page } });
    if (cta === "mb_mullybox") void trackEvent("mullybox_promo_click", { properties: { placement: `hero_${page}`, href: MULLYBOX_HREF } });
  };
  return (
    <section className="hbf hmb" id="hero" aria-labelledby="hmbTitle" onClick={onClick} data-home-hero="mullybox_2026">
      <picture className="hbf__bg" aria-hidden="true">
        <source media="(max-width: 600px) and (orientation: portrait)" srcSet={backgroundMobile} width={600} height={800} />
        <img src={backgroundDesktop} alt="" width={1920} height={800} fetchPriority="high" loading="eager" />
      </picture>
      <div className="hbf__in">
        <div className="hbf__intro">
          <p className="hmb__kick">New from Mully</p>
          <h1 id="hmbTitle">The mystery is back.</h1>
          <p className="hbf__dek">Mullybox 2.0 is live. Open a box on your phone and see what you got, right there.</p>
        </div>
        <div className="hbf__right">
          <div className="hbf__cards">
            <a className="hbf__card hbf__card--mb" href={MULLYBOX_HREF} data-hero-cta="mb_mullybox">
              <div className="hbf__band">
                <img className="hbf__art" src="/real/tile-gear.webp" alt="" width={960} height={600} loading="eager" />
                <span className="hbf__tag">New</span>
                <div className="hbf__fan">
                  {MULLYBOX_PRIZES.map(p => <img key={p.src} src={p.src} alt={p.alt} width={400} height={400} loading="eager" />)}
                </div>
              </div>
              <div className="hbf__body">
                <p className="hbf__k">No subscription</p>
                <h2>Mullybox 2.0</h2>
                <p className="hbf__s">Every open has a shot at Omega, TAG Heuer or Vessel.</p>
                <span className="hbf__btn">Open a Mullybox</span>
              </div>
            </a>
            <a className="hbf__card hbf__card--gs" href="/lp/gift-season" data-hero-cta="mb_gift_season">
              <div className="hbf__band">
                <img className="hbf__art" src="/real/gift-season-card.webp" alt="Golf polos and a quarter zip from Quiet Golf and Olydoe, the kind of pieces each season brings" width={960} height={600} loading="eager" />
                <span className="hbf__tag">{giftFrom ? `From ${giftFrom}` : "Paid once, never renews"}</span>
              </div>
              <div className="hbf__body">
                <p className="hbf__k">Giving a gift?</p>
                <h2>Gift a Season</h2>
                <p className="hbf__s">Reserve, picked for them in their sizes. 1, 2 or 4 seasons, paid once{giftSavings ? `, save up to ${giftSavings}` : ""}.</p>
                <span className="hbf__btn">Give a season</span>
              </div>
            </a>
          </div>
          <p className="hbf__fine">Prizes shown are examples from the prize pool. What&rsquo;s available can change.</p>
          {showGiftTiers && (
            <p className="hgh__tiers">
              <span>Gifts by price:</span>
              {GIFT_TIERS.map(t => <a key={t.key} href={`/shop/gifts/${t.key}`} data-hero-cta={`mb_tier_${t.key}`}>{t.title}</a>)}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
