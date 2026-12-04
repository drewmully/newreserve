"use client";
/* eslint-disable @next/next/no-img-element */
/* eslint-disable @next/next/no-html-link-for-pages */
/**
 * Cyber Monday 2026 gift hero on "/" and "/shop" (CM_GIFT_HERO in
 * src/lib/homeHero.ts). The server decides whether it renders; this also
 * re-checks the end time in the browser so a cached page swaps back to
 * `fallback` (the page's normal hero) right at midnight ET.
 */
import { useEffect, useState, type ReactNode } from "react";
import { trackEvent } from "@/lib/tracking";
import { CM_GIFT_HERO } from "@/lib/homeHero";
import "./home-bf-hero.css";
import "./home-cm-hero.css";

export function HomeCmHero({ page, fallback, backgroundDesktop, backgroundMobile }: {
  page: "home" | "shop";
  fallback: ReactNode;
  backgroundDesktop: string;
  backgroundMobile: string;
}) {
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const left = Date.parse(CM_GIFT_HERO.endsAt) - Date.now();
    if (left <= 0) { setExpired(true); return; }
    const t = window.setTimeout(() => setExpired(true), Math.min(left, 2 ** 31 - 1));
    return () => window.clearTimeout(t);
  }, []);
  if (expired) return <>{fallback}</>;
  const track = (cta: string) => () =>
    void trackEvent("hero_cta_click", { properties: { cta, href: CM_GIFT_HERO.href, variant: "cm_gift_2026", page } });
  return (
    <section className="hbf hcm" id="hero" aria-labelledby="hcmTitle" data-home-hero="cm_gift_2026">
      <picture className="hbf__bg" aria-hidden="true">
        <source media="(max-width: 600px) and (orientation: portrait)" srcSet={backgroundMobile} width={600} height={800} />
        <img src={backgroundDesktop} alt="" width={1920} height={800} fetchPriority="high" loading="eager" />
      </picture>
      <div className="hcm__in">
        <div className="hcm__copy">
          <p className="hcm__kick">{CM_GIFT_HERO.eyebrow}</p>
          <h1 id="hcmTitle" className="hcm__h">{CM_GIFT_HERO.headline}</h1>
          <p className="hcm__sub">{CM_GIFT_HERO.sub}</p>
          <a className="hcm__btn" href={CM_GIFT_HERO.href} onClick={track("cm_gift_cta")}>{CM_GIFT_HERO.cta}</a>
          <p className="hcm__fine">Paid once, never renews. Applied automatically, no code.</p>
        </div>
        <a className="hcm__media" href={CM_GIFT_HERO.href} onClick={track("cm_gift_image")} tabIndex={-1} aria-hidden="true">
          <img src="/real/gift-season-card.webp" alt="" width={960} height={600} loading="eager" />
          <span className="hcm__tag">{CM_GIFT_HERO.tag}</span>
        </a>
      </div>
    </section>
  );
}
