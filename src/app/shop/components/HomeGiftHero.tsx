"use client";
/* eslint-disable @next/next/no-img-element */
/* eslint-disable @next/next/no-html-link-for-pages */
/**
 * Holiday 2026 gift hero on "/" and "/shop" (HOLIDAY_GIFT_HERO in
 * src/lib/homeHero.ts). Same two-card format Drew approved for the BFCM
 * hero: Gift a Season (gift subscription) and the Gift Guide (by price).
 *
 * Runs until the Christmas order-by date (GIFT_ORDER_BY), then each page
 * falls back to its normal photo hero. The server decides; the browser
 * re-checks so a cached page swaps back on time.
 */
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { trackEvent } from "@/lib/tracking";
import { giftOrderByShort, isPastGiftOrderBy } from "@/lib/giftGuideDates";
import { GIFT_TIERS } from "../shopCollections";
import "./home-bf-hero.css";
import "./home-gift-hero.css";

export function HomeGiftHero({ page, fallback, giftFrom, giftSavings, guidePhotos, backgroundDesktop, backgroundMobile }: {
  page: "home" | "shop";
  fallback: ReactNode;
  /** Lowest live Gift a Season price, formatted ("$125"), or null. */
  giftFrom: string | null;
  /** Largest live multi-season saving, formatted, or null. */
  giftSavings: string | null;
  /** Up to three gift guide packshots from live products. */
  guidePhotos: Array<{ src: string; alt: string }>;
  backgroundDesktop: string;
  backgroundMobile: string;
}) {
  const [expired, setExpired] = useState(false);
  useEffect(() => { if (isPastGiftOrderBy()) setExpired(true); }, []);
  if (expired) return <>{fallback}</>;
  const onClick = (e: MouseEvent<HTMLElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-hero-cta]");
    if (!el) return;
    void trackEvent("hero_cta_click", {
      properties: { cta: el.dataset.heroCta, href: el.getAttribute("href"), variant: "holiday_gift_2026", page },
    });
  };
  const orderBy = giftOrderByShort().replace(/^\w+, /, "");
  return (
    <section className="hbf hgh" id="hero" aria-labelledby="hghTitle" onClick={onClick} data-home-hero="holiday_gift_2026">
      <picture className="hbf__bg" aria-hidden="true">
        <source media="(max-width: 600px) and (orientation: portrait)" srcSet={backgroundMobile} width={600} height={800} />
        <img src={backgroundDesktop} alt="" width={1920} height={800} fetchPriority="high" loading="eager" />
      </picture>
      <div className="hbf__in">
        <div className="hbf__intro">
          <p className="hgh__kick">Order by {orderBy} for Christmas</p>
          <h1 id="hghTitle">Gifts for the golfer on your list.</h1>
          <p className="hbf__dek">Two easy ways to get it right.</p>
        </div>
        <div className="hbf__right">
          <div className="hbf__cards">
            <a className="hbf__card hbf__card--gs" href="/lp/gift-season" data-hero-cta="hg_gift_season">
              <div className="hbf__band">
                <img className="hbf__art" src="/real/gift-season-card.webp" alt="Golf polos and a quarter zip from Quiet Golf and Olydoe, the kind of pieces each season brings" width={960} height={600} loading="eager" />
                <span className="hbf__tag">{giftFrom ? `From ${giftFrom}` : "Paid once, never renews"}</span>
              </div>
              <div className="hbf__body">
                <p className="hbf__k">Gift subscription</p>
                <h2>Gift a Season</h2>
                <p className="hbf__s">Reserve, picked for them in their sizes. 1, 2 or 4 seasons, paid once{giftSavings ? `, save up to ${giftSavings}` : ""}.</p>
                <span className="hbf__btn">Give a season</span>
              </div>
            </a>
            <a className="hbf__card hgh__card--guide" href="/shop/gifts" data-hero-cta="hg_gift_guide">
              <div className="hbf__band">
                <div className="hgh__fan" aria-hidden={guidePhotos.length ? undefined : true}>
                  {guidePhotos.map(p => <img key={p.src} src={p.src} alt={p.alt} width={400} height={480} loading="eager" />)}
                </div>
                <span className="hbf__tag">Ready to wrap</span>
              </div>
              <div className="hbf__body">
                <p className="hbf__k">Gift guide</p>
                <h2>Gifts by price</h2>
                <p className="hbf__s">Vests, layers and stocking stuffers from brands he already likes.</p>
                <span className="hbf__btn">Shop gifts</span>
              </div>
            </a>
          </div>
          <p className="hgh__tiers">
            <span>Shop by price:</span>
            {GIFT_TIERS.map(t => <a key={t.key} href={`/shop/gifts/${t.key}`} data-hero-cta={`hg_tier_${t.key}`}>{t.title}</a>)}
          </p>
        </div>
      </div>
    </section>
  );
}
