"use client";

/**
 * /lp/gift-season: Gift a Season of Mully Reserve.
 *
 * Prepaid, one checkout, no auto-renewal, no reveal. The gifter picks a
 * Reserve tier (Step 1), 1, 2 or 4 seasons (Step 2, prices come from the
 * Shopify variants of that tier), enters the recipient's
 * first name and sizes, an optional note and email, and where season 1
 * ships, then pays once through Shopify checkout. Season 1 ships right away.
 * Copy rules: no em dashes, "Reserve" never "box".
 */

import { giftFaq } from "@/lib/gifts/giftSeasonFaq";
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { trackEvent } from "@/lib/tracking";
import { captureAttributionFromUrl } from "@/lib/attribution";
import { ShopSeasonalHeader } from "@/app/shop/components/ShopSeasonalHeader";
import {
  HERO_EYEBROW,
  HERO_HEADLINE,
  HERO_LINE,
  HeroMedia,
  HeroTrustRow,
  type GiftHeroVariant,
} from "./GiftSeasonHero";
import {
  DEFAULT_GIFT_TIER,
  FREE_SHIPPING_THRESHOLD,
  GIFT_RESERVE_TIERS,
  GIFT_SEASON_SALE,
  GIFT_TIER_OPTIONS,
  formatUsd,
  getGiftTier,
  giftSaleBannerText,
  giftSaleDiscount,
  giftSalePrice,
  isGiftSaleActive,
  perSeasonPrice,
  seasonSavings,
  withLivePrices,
  type GiftReserveTier,
  type GiftSeasonCount,
} from "@/lib/gifts/giftSeason";
import {
  createClientGiftToken,
  createGiftSeasonCheckout,
  validateGiftSeasonInput,
} from "@/lib/giftSeasonCheckout";
import {
  GIFT_SEASON_SHIP_WINDOW,
  GIFT_SEASON_SHIP_WINDOW_CONFIRMED,
  GIFT_SEASON_SHOW_FREE_SHIPPING_EXCHANGES,
  giftSeasonTimingLine,
} from "@/lib/gifts/giftSeasonConfig";
import { SHIP_MODE_COPY, type GiftShipMode } from "@/lib/gifts/giftSeason";
import { EMPTY_SIZING, requiredSizingCount, type GiftSizing } from "@/lib/gifts/giftSizing";
import { GiftSizingFields } from "@/app/components/gifts/GiftSizingFields";
import { giftNoticeDateBounds, newYorkToday } from "@/lib/gifts/giftRecipientNotice";
import {
  GIFT_POST_CUTOFF_NOTIFY_LINE,
  GIFT_POST_HOLIDAY_COPY,
  GIFT_UNIVERSAL_FIT_LINE,
  GIFT_CHRISTMAS_END,
  giftNotifyToggleSub,
  isPostCutoffGiftWindow,
  type GiftHolidayState,
} from "@/lib/giftGuideDates";
import { ShopFooter } from "@/app/shop/components/ShopFooter";

const LP_SOURCE = "lp_gift_season";

/** Real Reserve unboxing photo (approved by Drew for the gift moment). */
const GIFT_MOMENT_IMAGE = "/real/season-grid.webp";

/** Every multi-season length ships one Reserve every 3 months; 1 season is a single Reserve. */
const QUARTERLY_LINE = "Multi-season gifts ship quarterly, one Reserve every 3 months.";
function shipCadence(seasons: GiftSeasonCount): string {
  return seasons === 1 ? "One Reserve" : "Quarterly, every 3 months";
}

const OPTION_COPY: Record<GiftSeasonCount, { title: string; detail: string; badge?: string }> = {
  1: { title: "1 season", detail: "One Reserve, ships once" },
  2: { title: "2 seasons", detail: "Two Reserves, ships quarterly" },
  4: { title: "4 seasons", detail: "Four Reserves, ships quarterly", badge: "Full year, best value" },
};

export const GIFT_STEPS = [
  { title: "Choose a Reserve, a length and their sizes", body: "Pick Classic or Signature, 1, 2 or 4 seasons, then add their usual sizes and a note." },
  {
    title: "We ship the first one now",
    body: GIFT_SEASON_SHIP_WINDOW_CONFIRMED
      ? `Season 1 ships in ${GIFT_SEASON_SHIP_WINDOW}, to them or to you to hand over.`
      : "Season 1 ships to them, or to you to hand over.",
  },
  {
    title: "The next seasons ship every 3 months",
    body: GIFT_SEASON_SHOW_FREE_SHIPPING_EXCHANGES
      ? "Hand-picked by a Mully stylist, with free shipping and free exchanges."
      : GIFT_UNIVERSAL_FIT_LINE,
  },
];

/**
 * Update-sizes claim only when the picked length has later seasons
 * (/gift-address takes sizes for seasons 2..N until each one is ordered; a
 * 1-season gift has nothing left to change). Otherwise the universal line.
 */
export const GIFT_MULTI_UPDATE_LINE = "They can update their sizes and address before each season.";
export function giftUpdateLine(seasons: number | null | undefined): string {
  return seasons && seasons >= 2 ? GIFT_MULTI_UPDATE_LINE : GIFT_UNIVERSAL_FIT_LINE;
}

/** How-it-works steps for the picked length (null = unknown). */
export function giftSteps(seasons: number | null | undefined): typeof GIFT_STEPS {
  // A 1-season gift has no "next seasons": retitle the last step.
  if (seasons === 1) {
    return GIFT_STEPS.map((s, i) => (i === GIFT_STEPS.length - 1 ? { ...s, title: "Picked for their fit" } : s));
  }
  if (!seasons || seasons < 2) return GIFT_STEPS;
  return GIFT_STEPS.map((s, i) =>
    i === GIFT_STEPS.length - 1
      ? {
          ...s,
          body: GIFT_SEASON_SHOW_FREE_SHIPPING_EXCHANGES
            ? "Hand-picked by a Mully stylist, with free shipping and free exchanges. They can update sizes or address before each one."
            : "Hand-picked by a Mully stylist. They can update sizes or address before each one.",
        }
      : s
  );
}

/** Struck-through original plus the sale price, or just the price. */
function SalePrice({
  price,
  percentOff,
  strikeClassName = "",
  testId,
}: {
  price: number;
  percentOff: number;
  strikeClassName?: string;
  testId?: string;
}) {
  if (!(percentOff > 0)) return <span data-testid={testId}>{formatUsd(price)}</span>;
  return (
    <span data-testid={testId}>
      <s className={`font-sans font-normal text-[0.6em] align-middle mr-1.5 decoration-1 ${strikeClassName}`}>
        <span className="sr-only">Was </span>
        {formatUsd(price)}
      </s>
      <span className="sr-only">Now </span>
      {formatUsd(giftSalePrice(price, percentOff))}
    </span>
  );
}

export default function GiftSeasonLPClient({
  livePrices = null,
  heroVariant = "a",
  saleActive = false,
  holidayState = "holiday",
}: {
  /** holiday | post | evergreen, decided on the server (page.tsx). */
  holidayState?: GiftHolidayState;
  /** Decided on the server (page.tsx) so SSR and hydration agree. */
  saleActive?: boolean;
  /** Hero option for Drew's comparison (?hero=a|b). Defaults to A. */
  heroVariant?: GiftHeroVariant;
  /** Live Storefront variant prices keyed by numeric variant id. */
  livePrices?: Record<string, number> | null;
}) {
  const tierOptions = useMemo(
    () => ({
      classic: withLivePrices(GIFT_TIER_OPTIONS.classic, livePrices),
      signature: withLivePrices(GIFT_TIER_OPTIONS.signature, livePrices),
    }),
    [livePrices]
  );
  const [tier, setTier] = useState<GiftReserveTier>(DEFAULT_GIFT_TIER);
  const tierConfig = getGiftTier(tier);
  const options = tierOptions[tier];
  const [seasons, setSeasons] = useState<GiftSeasonCount>(4);
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sizing, setSizing] = useState<GiftSizing>(EMPTY_SIZING);
  const [shipMode, setShipMode] = useState<GiftShipMode>("to_recipient");
  // Opt-in gift note emailed to the recipient on a New York calendar date.
  const [notifyRecipient, setNotifyRecipient] = useState(false);
  const [notifyOn, setNotifyOn] = useState(() => newYorkToday(Date.now()));
  const formStarted = useRef(false);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  const pickerSectionRef = useRef<HTMLElement | null>(null);
  const detailsSectionRef = useRef<HTMLElement | null>(null);

  // Mobile: the Alhena chat launcher (#helix-chat-container) floats over the
  // hero CTA and the season cards. Hide it while either is on screen; it
  // returns once the visitor scrolls past. CSS limits this to <sm.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const targets = [
      document.querySelector<HTMLElement>("[data-testid=gift-hero-cta]"),
      pickerRef.current,
    ].filter((el): el is HTMLElement => !!el);
    if (targets.length === 0) return;
    const cls = "gs-hide-chat";
    const visible = new Set<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target);
          else visible.delete(e.target);
        }
        document.body.classList.toggle(cls, visible.size > 0);
      },
      { threshold: 0 }
    );
    targets.forEach((t) => io.observe(t));
    return () => {
      io.disconnect();
      document.body.classList.remove(cls);
    };
  }, [heroVariant]);

  function changeLength() {
    trackEvent("gift_season_summary_change_clicked", {
      properties: { seasons, hero: heroVariant, lp_source: LP_SOURCE },
    }).catch(() => {});
    pickerSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function scrollToPicker(target: "picker" | "details" | "moment") {
    trackEvent("gift_season_hero_cta_clicked", {
      properties: { hero: heroVariant, target, seasons, lp_source: LP_SOURCE },
    }).catch(() => {});
    const el = target === "details" ? detailsSectionRef.current : pickerSectionRef.current;
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  // Cutoff copy is evaluated at view time, so the page flips after the
  // order-by date without a redeploy.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setTimeout(() => setNow(Date.now()), 0);
    // Drop the sale display at endsAt if the page is left open.
    const left = Date.parse(GIFT_SEASON_SALE.endsAt) - Date.now();
    const end = left > 0 && left < 86_400_000 ? setTimeout(() => setNow(Date.now()), left + 1000) : null;
    return () => {
      clearTimeout(t);
      if (end) clearTimeout(end);
    };
  }, []);
  // Server decides first (no hydration mismatch); the client only turns it off.
  const saleOn = saleActive && isGiftSaleActive(now);
  const pct = saleOn ? GIFT_SEASON_SALE.percentOff : 0;
  const shown = (p: number) => giftSalePrice(p, pct);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const option = useMemo(
    () => options.find((o) => o.seasons === seasons)!,
    [options, seasons]
  );

  const allOptions = useMemo(() => [...tierOptions.classic, ...tierOptions.signature], [tierOptions]);
  const fromPrice = useMemo(() => Math.min(...allOptions.map((o) => o.price)), [allOptions]);
  const singlePrice = useMemo(
    () => options.find((o) => o.seasons === 1)?.price ?? 0,
    [options]
  );
  const checkoutReady = option.variantId !== "";
  const total = shown(option.price);
  // Shipping is charged on gift orders today (verified on Shopify orders
  // 12/7). The free-shipping line only shows once the confirmed flag is on.
  const freeShipping =
    GIFT_SEASON_SHOW_FREE_SHIPPING_EXCHANGES &&
    (tier === "signature" || total >= FREE_SHIPPING_THRESHOLD);
  const optionSave = seasonSavings(shown(option.price), option.seasons, singlePrice);

  function handleFirstFocus(e: React.FocusEvent<HTMLElement>) {
    if (formStarted.current) return;
    const field = (e.target as HTMLInputElement).name;
    if (!field) return;
    formStarted.current = true;
    trackEvent("gift_season_form_started", {
      properties: { seasons, field, lp_source: LP_SOURCE },
    }).catch(() => {});
  }

  function clickPostHoliday(target: "recipient_email" | "reserve") {
    trackEvent("gift_season_post_holiday_cta_clicked", {
      properties: { target, lp_source: LP_SOURCE },
    }).catch(() => {});
  }

  function openNotifyFromPromo() {
    trackEvent("gift_season_notify_promo_click", {
      properties: { placement: "hero", seasons, hero: heroVariant, lp_source: LP_SOURCE },
    }).catch(() => {});
    detailsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function toggleNotify(next: boolean) {
    setNotifyRecipient(next);
    // Re-anchor to today (New York) if the picked date is now out of range.
    const b = giftNoticeDateBounds(Date.now());
    if (next && (notifyOn < b.min || notifyOn > b.max)) setNotifyOn(b.min);
    trackEvent("gift_season_notify_toggled", {
      properties: { seasons, enabled: next, ship_mode: shipMode, lp_source: LP_SOURCE },
    }).catch(() => {});
  }

  function pickShipMode(next: GiftShipMode) {
    setShipMode(next);
    trackEvent("gift_season_ship_mode_selected", {
      properties: { seasons, ship_mode: next, lp_source: LP_SOURCE },
    }).catch(() => {});
  }

  useEffect(() => {
    captureAttributionFromUrl();
    trackEvent("gift_season_view", { properties: { lp_source: LP_SOURCE, hero: heroVariant } }).catch(() => {});
  }, []);

  function pickTier(next: GiftReserveTier) {
    setTier(next);
    trackEvent("gift_season_tier_selected", {
      properties: { tier: next, seasons, sale: saleOn, lp_source: LP_SOURCE },
    }).catch(() => {});
  }

  function pick(n: GiftSeasonCount) {
    setSeasons(n);
    trackEvent("gift_season_length_selected", {
      properties: {
        seasons: n,
        tier,
        value: options.find((o) => o.seasons === n)?.price ?? null,
        lp_source: LP_SOURCE,
      },
    }).catch(() => {});
  }

  async function handleCheckout() {
    setError(null);
    const input = {
      seasons,
      tier,
      recipientName,
      recipientEmail,
      message,
      sizing,
      shipMode,
      notifyRecipient,
      notifyOn: notifyRecipient ? notifyOn : undefined,
      giftToken: createClientGiftToken(),
      lpSource: LP_SOURCE,
    };
    const invalid = validateGiftSeasonInput(input);
    if (invalid) {
      setError(invalid);
      trackEvent("gift_season_form_error", {
        properties: { seasons, reason: invalid, ship_mode: shipMode, lp_source: LP_SOURCE },
      }).catch(() => {});
      return;
    }
    try {
      // Read by the confirmation page for mode-specific next steps.
      window.localStorage.setItem(
        "mully_gift_season_last",
        JSON.stringify({ t: input.giftToken, name: recipientName.trim(), mode: shipMode, seasons, tier, email: recipientEmail.trim().length > 0, notifyOn: notifyRecipient ? notifyOn : null, at: Date.now() })
      );
    } catch {
      /* ignore */
    }
    setLoading(true);
    trackEvent("gift_season_checkout_clicked", {
      properties: {
        seasons,
        tier,
        sale: saleOn,
        value: total,
        currency: "USD",
        has_message: message.trim().length > 0,
        has_recipient_email: recipientEmail.trim().length > 0,
        notify_recipient: notifyRecipient,
        notify_on: notifyRecipient ? notifyOn : null,
        ship_mode: shipMode,
        lp_source: LP_SOURCE,
      },
    }).catch(() => {});
    try {
      const url = await createGiftSeasonCheckout(input);
      window.location.href = url;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not start checkout.";
      trackEvent("gift_season_checkout_error", {
        properties: { seasons, error: msg.slice(0, 200), lp_source: LP_SOURCE },
      }).catch(() => {});
      setError("Could not start checkout. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-bone text-charcoal">
      <style>{`@media (max-width: 639px) { body.gs-hide-chat #helix-chat-container { opacity: 0 !important; visibility: hidden !important; pointer-events: none !important; transition: opacity 150ms; } }`}</style>
      <ShopSeasonalHeader accent="#4A3528" returnsLabel="Easy Returns" />
      <main className="pt-24">
        {saleOn ? (
          <div
            className="bg-forest text-bone text-center px-4 py-2.5 text-[12px] sm:text-[13px] leading-snug tracking-[0.01em]"
            role="note"
            data-testid="gift-sale-banner"
          >
            {giftSaleBannerText()}
          </div>
        ) : null}
        <section
          className="lg:grid lg:grid-cols-2 lg:min-h-[calc(100svh-96px)]"
          data-testid={`gift-hero-${heroVariant}`}
        >
          {/* Desktop: full-bleed image fills the left half, matched to the picker column height. */}
          <div className="relative hidden lg:block">
            <HeroMedia variant={heroVariant} priority />
          </div>

          <div className="px-5 pt-5 sm:px-8 lg:px-14 xl:px-20 lg:py-10 flex flex-col justify-center">
            <div className="w-full max-w-[560px] lg:mx-auto">
              {holidayState === "post" ? (
                <PostHolidayHero onClick={clickPostHoliday} />
              ) : null}
              <div className={`text-[11px] uppercase tracking-[0.12em] text-[#5b613f]${holidayState === "post" ? " mt-8 pt-6 border-t border-forest/15" : ""}`}>
                {holidayState === "post" ? GIFT_POST_HOLIDAY_COPY.giftLead : HERO_EYEBROW}
              </div>
              {holidayState === "post" ? (
                <h2
                  className="font-serif font-normal text-[24px] sm:text-[28px] leading-[1.15] tracking-[-0.02em] text-[#111] mt-2"
                  data-testid="gift-hero-headline"
                >
                  {HERO_HEADLINE}
                </h2>
              ) : (
                <h1
                  className="font-serif font-normal text-[30px] sm:text-[40px] lg:text-[clamp(40px,3.6vw,52px)] leading-[1.1] tracking-[-0.025em] text-[#111] mt-2 lg:mt-3"
                  data-testid="gift-hero-headline"
                >
                  {HERO_HEADLINE}
                </h1>
              )}
              <p className="text-[14px] lg:text-[15px] leading-[1.55] text-[#625e55] mt-2.5 lg:mt-3">{HERO_LINE}</p>
              {/* Order-by date through Christmas Day only (isPostCutoffGiftWindow): point last-minute buyers at the gift note. Retired from Dec 26. */}
              {holidayState === "holiday" && isPostCutoffGiftWindow(new Date(now)) ? (
                <button
                  type="button"
                  onClick={openNotifyFromPromo}
                  data-testid="gift-notify-promo"
                  data-gift-notify-promo="hero"
                  className="mt-2.5 text-left text-[13px] lg:text-[14px] leading-snug text-forest underline underline-offset-4 decoration-forest/40 hover:decoration-forest"
                >
                  {GIFT_POST_CUTOFF_NOTIFY_LINE}
                </button>
              ) : null}

              {/* Mobile: compact full-bleed image, CTA and trust row above the fold. */}
              <div className="lg:hidden">
                <div className="relative -mx-5 sm:-mx-8 mt-4 h-[360px] sm:h-[460px]">
                  <HeroMedia variant={heroVariant} priority />
                </div>
                <div className="mt-4 flex items-center gap-4">
                  <a
                    href="#gift-picker"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToPicker("picker");
                    }}
                    data-testid="gift-hero-cta"
                    className="inline-flex flex-1 items-center justify-center min-h-12 bg-ember hover:bg-ember/90 text-bone px-6 rounded-md text-sm font-medium tracking-wide transition"
                  >
                    Choose the Reserve
                  </a>
                  <div className="shrink-0 text-right">
                    <div className="text-[10px] uppercase tracking-[0.14em] text-[#625e55]">From</div>
                    <div className="font-serif text-[22px] leading-none text-[#111] whitespace-nowrap" data-testid="gift-hero-from">
                      <SalePrice price={fromPrice} percentOff={pct} strikeClassName="text-[#625e55]" />
                    </div>
                  </div>
                </div>
                <HeroTrustRow className="mt-3" />
              </div>

              <section
                id="gift-picker"
                ref={pickerSectionRef}
                className="mt-10 lg:mt-7 scroll-mt-28"
                aria-label="Choose the Reserve and a gift length"
              >
                <h2 className="text-[11px] uppercase tracking-[0.12em] text-[#5b613f] mb-2 font-normal" data-testid="gift-step-1-label">
                  Step 1 of 3 · Choose the Reserve
                </h2>
                <div
                  ref={pickerRef}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1"
                  role="radiogroup"
                  aria-label="Reserve"
                >
                  {GIFT_RESERVE_TIERS.map((t) => {
                    const active = t.id === tier;
                    const from = Math.min(...tierOptions[t.id].map((o) => o.price));
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={`tier-${t.id}`}
                        onClick={() => pickTier(t.id)}
                        className={`relative text-left rounded-md border px-4 pt-4 pb-3.5 transition flex flex-col ${
                          active
                            ? "border-forest bg-forest text-bone"
                            : "border-forest/20 bg-bone hover:border-forest/40"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="font-serif text-[19px] leading-tight">{t.name}</div>
                          <span
                            aria-hidden="true"
                            className={`mt-1 h-4 w-4 shrink-0 rounded-full border ${
                              active ? "border-bone border-[5px]" : "border-charcoal/35"
                            }`}
                          />
                        </div>
                        <div className={`text-[12px] mt-1 leading-snug ${active ? "text-bone/85" : "text-charcoal/70"}`}>
                          {t.line}
                        </div>
                        {t.badges.length ? (
                          <div className="flex flex-wrap gap-1.5 mt-2.5">
                            {t.badges.map((b) => (
                              <span
                                key={b}
                                className={`text-[9.5px] uppercase tracking-[0.12em] px-1.5 py-0.5 rounded-sm whitespace-nowrap ${
                                  active ? "bg-bone/15 text-bone" : "bg-forest/[0.08] text-forest"
                                }`}
                              >
                                {b}
                              </span>
                            ))}
                          </div>
                        ) : null}
                        <div className={`mt-auto pt-3 text-[12px] ${active ? "text-bone/85" : "text-charcoal/70"}`}>
                          From{" "}
                          <span className={`font-serif text-[17px] ${active ? "text-bone" : "text-forest"}`} data-testid={`tier-${t.id}-from`}>
                            <SalePrice price={from} percentOff={pct} strikeClassName={active ? "text-bone/70" : "text-charcoal/55"} />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <h2 className="text-[11px] uppercase tracking-[0.12em] text-[#5b613f] mt-7 mb-2 font-normal" data-testid="gift-step-2-label">
                  Step 2 of 3 · Choose a gift length
                </h2>
                <div
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2 pt-1"
                  role="radiogroup"
                  aria-label="Gift length"
                >
                  {options.map((o) => {
                    const active = o.seasons === seasons;
                    const copy = OPTION_COPY[o.seasons];
                    const each = perSeasonPrice(o.price, o.seasons);
                    const save = seasonSavings(shown(o.price), o.seasons, singlePrice);
                    return (
                      <button
                        key={o.seasons}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={`season-${o.seasons}`}
                        onClick={() => pick(o.seasons)}
                        className={`relative text-left rounded-md border px-3 py-3 transition flex sm:block items-center justify-between gap-3 ${
                          active
                            ? "border-forest bg-forest text-bone"
                            : "border-forest/20 bg-bone hover:border-forest/40"
                        }`}
                      >
                        {copy.badge ? (
                          <span
                            className={`absolute -top-2 right-2 sm:left-2 sm:right-auto whitespace-nowrap text-[9px] uppercase tracking-[0.12em] px-1.5 py-0.5 rounded ${
                              active ? "bg-ember text-bone" : "bg-ember/90 text-bone"
                            }`}
                          >
                            {copy.badge}
                          </span>
                        ) : null}
                        <div className="min-w-0">
                          <div className="text-sm font-medium">{copy.title}</div>
                          <div className={`text-[11px] mt-0.5 sm:mt-1 leading-snug ${active ? "text-bone/80" : "text-charcoal/60"}`}>
                            {copy.detail}
                          </div>
                        </div>
                        <div className="text-right sm:text-left sm:mt-2 shrink-0">
                          <div className={`font-serif text-xl whitespace-nowrap ${active ? "text-bone" : "text-forest"}`} data-testid={`season-${o.seasons}-price`}>
                            <SalePrice price={o.price} percentOff={pct} strikeClassName={active ? "text-bone/70" : "text-charcoal/55"} />
                          </div>
                          <div
                            className={`text-[11px] leading-snug ${active ? "text-bone/85" : "text-charcoal/70"}`}
                            data-testid={`season-${o.seasons}-each`}
                          >
                            {formatUsd(shown(each))} per season
                          </div>
                          {save > 0 ? (
                            <div
                              className={`text-[11px] font-medium leading-snug ${active ? "text-bone" : "text-[#9a4c14]"}`}
                              data-testid={`season-${o.seasons}-save`}
                            >
                              Save {formatUsd(save)}
                            </div>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-charcoal/70 mt-3 leading-relaxed" data-testid="gift-season-timing">
                  {giftSeasonTimingLine({ now })} {QUARTERLY_LINE}
                </p>

                {/* Desktop: one CTA to step 3, trust row directly under it. */}
                <div className="hidden lg:block mt-5">
                  <a
                    href="#gift-details"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToPicker("details");
                    }}
                    data-testid="gift-hero-cta-desktop"
                    className="flex w-full items-center justify-center min-h-12 bg-ember hover:bg-ember/90 text-bone px-6 rounded-md text-sm font-medium tracking-wide transition"
                  >
                    Continue with {tierConfig.name}, {option.label} · {formatUsd(total)}
                  </a>
                  <HeroTrustRow className="mt-3 justify-center" />
                </div>
              </section>
            </div>
          </div>
        </section>

        <section
          id="gift-details"
          ref={detailsSectionRef}
          className="max-w-2xl lg:max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 mt-10 lg:mt-16 scroll-mt-28"
          data-testid="gift-season-details"
        >
          <div className="text-[11px] uppercase tracking-[0.12em] text-[#5b613f]" data-testid="gift-step-3-label">Step 3 of 3</div>
          <h2 className="font-serif font-normal text-[25px] lg:text-[30px] leading-[1.2] tracking-[-0.025em] text-[#111] mt-1 mb-4">
            Who is it for?
          </h2>
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10 lg:items-start">
            <div onFocusCapture={handleFirstFocus}>
              <div className="bg-bone-dark/40 rounded-lg border border-forest/15 p-5">
                <div className="space-y-5">
                  <Field label="Recipient first name">
                    <input
                      type="text"
                      name="recipientName"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="Their first name"
                      autoComplete="off"
                      className="w-full bg-bone border border-forest/20 rounded px-3 py-2.5 text-sm focus:outline-none focus:border-forest"
                    />
                  </Field>

                  <div data-testid="gift-season-sizing">
                    <div className="flex items-baseline justify-between gap-3 border-t border-forest/15 pt-4">
                      <div className="text-sm text-[#111]">Their sizes</div>
                      <div className="text-[11px] text-charcoal/60">Not sure? Pick their usual size.</div>
                    </div>
                    <div className="mt-3">
                      <GiftSizingFields value={sizing} onChange={setSizing} compact collapseOptional />
                    </div>
                  </div>

                  <div className="border-t border-forest/15 pt-4 space-y-3">
                    <Field label="Your note" optional="optional">
                      <textarea
                        name="message"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="A few words to go with the gift"
                        rows={3}
                        maxLength={500}
                        className="w-full bg-bone border border-forest/20 rounded px-3 py-2.5 text-sm focus:outline-none focus:border-forest resize-none"
                      />
                    </Field>
                    <Field
                      label="Recipient email"
                      optional={notifyRecipient ? undefined : "optional"}
                      hint={
                        notifyRecipient
                          ? "We send the gift note here. Also used for address and size updates."
                          : "Only used for address and size updates after the first one arrives."
                      }
                    >
                      <input
                        type="email"
                        name="recipientEmail"
                        value={recipientEmail}
                        onChange={(e) => setRecipientEmail(e.target.value)}
                        placeholder="their@email.com"
                        autoComplete="off"
                        inputMode="email"
                        required={notifyRecipient}
                        aria-required={notifyRecipient}
                        data-testid="gift-recipient-email"
                        className="w-full bg-bone border border-forest/20 rounded px-3 py-2.5 text-sm focus:outline-none focus:border-forest"
                      />
                    </Field>
                    <div
                      className={`rounded-md border transition ${
                        notifyRecipient ? "border-forest bg-forest/[0.06]" : "border-forest/20 bg-bone"
                      }`}
                      data-testid="gift-notify"
                    >
                      <label className="flex items-start gap-2.5 px-3 py-3 cursor-pointer">
                        <input
                          type="checkbox"
                          name="notifyRecipient"
                          checked={notifyRecipient}
                          onChange={(e) => toggleNotify(e.target.checked)}
                          data-testid="gift-notify-toggle"
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[#1E3D2E]"
                        />
                        <span>
                          <span className="block text-sm text-[#111]">Email them a gift note</span>
                          <span className="block text-[11px] text-charcoal/65 leading-snug mt-0.5" data-testid="gift-notify-toggle-sub">
                            {giftNotifyToggleSub(holidayState === "holiday" ? new Date(now) : new Date(GIFT_CHRISTMAS_END))}
                          </span>
                        </span>
                      </label>
                      {notifyRecipient ? (
                        <div className="px-3 pb-3 space-y-2.5" data-testid="gift-notify-details">
                          <Field label="Send the note on">
                            <input
                              type="date"
                              name="notifyOn"
                              value={notifyOn}
                              min={giftNoticeDateBounds(now).min}
                              max={giftNoticeDateBounds(now).max}
                              onChange={(e) => setNotifyOn(e.target.value)}
                              required
                              data-testid="gift-notify-date"
                              className="w-full bg-bone border border-forest/20 rounded px-3 py-2.5 text-sm focus:outline-none focus:border-forest"
                            />
                          </Field>
                          <p className="text-[12px] text-charcoal/75 leading-relaxed" data-testid="gift-notify-copy">
                            We email {recipientName.trim() || "them"} a note on the date you pick
                            {message.trim() ? " with your message" : ""}, letting them know{" "}
                            {seasons === 1 ? "a season" : `${seasons} seasons`} of Mully Reserve{" "}
                            {seasons === 1 ? "is" : "are"} theirs.{" "}
                            {shipMode === "to_recipient"
                              ? "The first one still ships to the address you enter at checkout."
                              : "The first one still ships to you, at the address you enter at checkout."}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <fieldset className="border-t border-forest/15 pt-4" data-testid="gift-season-ship-mode">
                    <legend className="text-sm text-[#111] float-left w-full mb-2.5">
                      Where should the first one ship?
                    </legend>
                    <div className="clear-both grid grid-cols-1 sm:grid-cols-2 gap-2" role="radiogroup" aria-label="Where should the first one ship?">
                      {(["to_recipient", "to_purchaser"] as const).map((m) => {
                        const active = shipMode === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => pickShipMode(m)}
                            data-testid={`ship-mode-${m}`}
                            className={`text-left rounded-md border px-3 py-3 transition flex gap-2.5 ${
                              active ? "border-forest bg-forest/[0.06]" : "border-forest/20 bg-bone hover:border-forest/40"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border ${
                                active ? "border-forest border-[5px]" : "border-charcoal/35"
                              }`}
                            />
                            <span>
                              <span className="block text-sm text-[#111]">{SHIP_MODE_COPY[m].label}</span>
                              <span className="block text-[11px] text-charcoal/65 leading-snug mt-0.5">
                                {SHIP_MODE_COPY[m].hint}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                </div>

                <div className="mt-4 pt-4 border-t border-forest/15 lg:hidden" data-testid="gift-summary-mobile">
                  <div className="text-[11px] uppercase tracking-[0.14em] text-charcoal/60">
                    {tierConfig.name}, {option.label}
                  </div>
                  {saleOn ? (
                    <div className="mt-2 space-y-1 text-[12px] text-[#625e55]">
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span>{formatUsd(option.price)}</span>
                      </div>
                      <div className="flex justify-between text-[#9a4c14]" data-testid="gift-sale-line-mobile">
                        <span>{GIFT_SEASON_SALE.name} {GIFT_SEASON_SALE.percentOff}% off</span>
                        <span>-{formatUsd(giftSaleDiscount(option.price, pct))}</span>
                      </div>
                    </div>
                  ) : null}
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-sm text-[#111]">Total</span>
                    <span className="font-serif text-3xl text-forest" data-testid="season-total">
                      {formatUsd(total)}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-charcoal/60">
                    {formatUsd(perSeasonPrice(total, option.seasons))} per season · Paid once, never renews.
                  </div>
                  <div className="mt-0.5 text-[11px] text-charcoal/60" data-testid="season-cadence-mobile">
                    {option.seasons === 1 ? "Ships once, one Reserve." : "Ships quarterly, one Reserve every 3 months."}
                  </div>
                  <div className="mt-0.5 text-[11px] text-charcoal/60" data-testid="season-shipping-mobile">
                    {freeShipping ? "Free shipping." : "Shipping calculated at checkout."}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCheckout}
                  disabled={loading || !checkoutReady}
                  aria-disabled={loading || !checkoutReady}
                  data-testid="gift-season-checkout"
                  className="w-full mt-4 bg-ember hover:bg-ember/90 disabled:bg-charcoal/25 disabled:text-charcoal/70 disabled:cursor-not-allowed text-bone py-3.5 px-4 rounded-md text-sm font-medium tracking-wide transition"
                >
                  {!checkoutReady
                    ? `${tierConfig.name} is not available yet`
                    : loading
                      ? "Opening checkout..."
                      : `Give ${option.label} · ${formatUsd(total)}`}
                </button>
                {!checkoutReady ? (
                  <div className="mt-2 text-center text-[11px] text-charcoal/70" data-testid="gift-season-tier-unavailable">
                    Choose {getGiftTier(tier === "classic" ? "signature" : "classic").name} in Step 1 to give a Reserve today.
                  </div>
                ) : null}
                <div className="mt-3 text-center text-[11px] text-charcoal/60" data-testid="gift-season-microline">
                  Paid once. Never renews. Secure Shopify checkout.
                </div>

                {error ? (
                  <div
                    role="alert"
                    className="mt-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2"
                  >
                    {error}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Desktop order summary, right column next to the form. */}
            <aside
              className="hidden lg:block sticky top-28 rounded-lg border border-forest/15 bg-white/60 p-6"
              aria-label="Order summary"
              data-testid="gift-order-summary"
            >
              <div className="text-[11px] uppercase tracking-[0.12em] text-[#5b613f]">Order summary</div>
              <div className="mt-4 flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm text-[#111]">{tierConfig.name}, {option.label}</div>
                  <div className="text-[12px] text-[#625e55] mt-0.5">{OPTION_COPY[option.seasons].detail}</div>
                </div>
                <button
                  type="button"
                  onClick={changeLength}
                  className="shrink-0 text-[12px] text-[#111] underline underline-offset-4 decoration-charcoal/30 hover:decoration-charcoal"
                  data-testid="gift-summary-change"
                >
                  Change
                </button>
              </div>
              <div className="mt-4 pt-4 border-t border-forest/10 space-y-1.5 text-[12px] text-[#625e55]">
                <div className="flex justify-between">
                  <span>Per season</span>
                  <span>{formatUsd(perSeasonPrice(total, option.seasons))}</span>
                </div>
                <div className="flex justify-between" data-testid="gift-summary-cadence">
                  <span>Ships</span>
                  <span>{shipCadence(option.seasons)}</span>
                </div>
                {optionSave > 0 ? (
                  <div className="flex justify-between">
                    <span>Multi-season saving</span>
                    <span>{formatUsd(optionSave)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between" data-testid="gift-summary-shipping">
                  <span>Shipping</span>
                  <span>{freeShipping ? "Free" : "Calculated at checkout"}</span>
                </div>
                {recipientName.trim() ? (
                  <div className="flex justify-between">
                    <span>For</span>
                    <span className="truncate max-w-[160px] text-right">{recipientName.trim()}</span>
                  </div>
                ) : null}
                <div className="flex justify-between" data-testid="gift-summary-ship-to">
                  <span>Season 1 ships to</span>
                  <span>{shipMode === "to_recipient" ? "Them" : "You"}</span>
                </div>
                <div className="flex justify-between">
                  <span>Sizes</span>
                  <span data-testid="summary-sizes">{`${requiredSizingCount(sizing).done} of ${requiredSizingCount(sizing).total}`}</span>
                </div>
              </div>
              {saleOn ? (
                <div className="mt-4 pt-4 border-t border-forest/10 space-y-1.5 text-[12px] text-[#625e55]">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span data-testid="gift-summary-subtotal">{formatUsd(option.price)}</span>
                  </div>
                  <div className="flex justify-between text-[#9a4c14]" data-testid="gift-summary-sale">
                    <span>{GIFT_SEASON_SALE.name} {GIFT_SEASON_SALE.percentOff}% off</span>
                    <span>-{formatUsd(giftSaleDiscount(option.price, pct))}</span>
                  </div>
                </div>
              ) : null}
              <div className="mt-4 pt-4 border-t border-forest/10 flex items-baseline justify-between">
                <span className="text-sm text-[#111]">Total</span>
                <span className="font-serif text-[28px] leading-none text-[#111]" data-testid="gift-summary-total">
                  {formatUsd(total)}
                </span>
              </div>
              <div className="mt-2 text-right text-[11px] text-[#625e55]">Paid once, never renews.</div>
              <p className="mt-4 pt-4 border-t border-forest/10 text-[11px] leading-relaxed text-[#625e55]" data-testid="gift-summary-timing">
                {giftSeasonTimingLine({ now })}{option.seasons > 1 ? " Then one every 3 months." : ""}
              </p>
            </aside>
          </div>
        </section>


        {/* Gift moment: real product photography (season squares, public/real/SOURCES.md), below the fold so the
            hero keeps one focal point. Background matches the photo's
            backdrop so the square image blends into the band. */}
        <section
          className="mt-10 bg-[#1E3D2E] text-bone"
          data-testid="gift-moment"
          aria-labelledby="gift-moment-title"
        >
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 items-center">
            <div className="relative aspect-square w-full max-w-[560px] mx-auto lg:mx-0 lg:justify-self-end">
              <Image
                src={GIFT_MOMENT_IMAGE}
                alt="Three polos and a quarter zip, one for each season, from Quiet Golf, Olydoe and more"
                fill
                sizes="(min-width: 1024px) 560px, 100vw"
                className="object-cover"
              />
            </div>
            <div className="px-6 pb-12 lg:py-16 lg:pl-12 lg:pr-16 max-w-xl">
              <div className="text-[11px] tracking-[0.2em] uppercase text-bone/60">The gift moment</div>
              <h2 id="gift-moment-title" className="font-serif text-3xl sm:text-4xl leading-[1.1] mt-3">
                Something new to open every season.
              </h2>
              <p className="mt-4 text-sm sm:text-base text-bone/75 leading-relaxed">
                Each Reserve arrives packed and styled to them, in the sizes you pick. {giftUpdateLine(seasons)}
              </p>
              <button
                type="button"
                onClick={() => scrollToPicker("moment")}
                className="mt-7 inline-block bg-bone text-forest hover:bg-bone/90 py-3 px-7 rounded-md text-sm font-medium tracking-wide transition"
                data-testid="gift-moment-cta"
              >
                Choose the Reserve
              </button>
            </div>
          </div>
        </section>

        <section className="py-12 bg-bone-dark/30 border-y border-forest/10">
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <h2 className="font-serif text-2xl text-forest mb-6">How the gift works</h2>
            <ol className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {giftSteps(seasons).map((s, i) => (
                <li key={s.title} className="bg-bone rounded-lg border border-forest/10 p-5">
                  <div className="text-[11px] tracking-[0.2em] uppercase text-ember/80">
                    Step {i + 1}
                  </div>
                  <div className="font-serif text-lg text-forest mt-1">{s.title}</div>
                  <p className="text-sm text-charcoal/75 mt-2 leading-relaxed">{s.body}</p>
                </li>
              ))}
            </ol>
            <p className="text-xs text-charcoal/60 mt-6 leading-relaxed max-w-3xl">
              Multi-season gifts ship one Reserve every 3 months. Before the
              last one, we invite them to continue as a member. They are never
              charged unless they choose to join.
            </p>
          </div>
        </section>

        <section className="max-w-3xl mx-auto px-4 sm:px-6 py-12" data-testid="gift-season-faq">
          <h2 className="font-serif text-2xl text-forest mb-4">Questions</h2>
          <div className="divide-y divide-forest/15 border-y border-forest/15">
            {giftFaq(giftSeasonTimingLine({ now })).map((f) => (
              <details key={f.q} className="group py-3">
                <summary className="flex items-center justify-between gap-3 cursor-pointer list-none text-sm text-charcoal">
                  {f.q}
                  <span aria-hidden="true" className="text-forest/70 transition group-open:rotate-45 text-lg leading-none">+</span>
                </summary>
                <p className="text-sm text-charcoal/75 mt-2 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

      </main>
      <ShopFooter accent="#4A3528" />
    </div>
  );
}

function Field({
  label,
  hint,
  optional,
  children,
}: {
  label: string;
  hint?: string;
  optional?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-[11px] uppercase tracking-[0.15em] text-charcoal/65 mb-1.5">
        {label}
        {optional ? (
          <span className="text-charcoal/45 ml-1 normal-case tracking-normal">({optional})</span>
        ) : null}
      </span>
      {children}
      {hint ? <span className="block text-[10px] text-charcoal/55 mt-1">{hint}</span> : null}
    </label>
  );
}

/**
 * Post-holiday lead (Dec 26 to Jan 15, giftHolidayState "post"): recipients
 * first, then self-buyers to Reserve. Gift buying continues below it.
 */
export function PostHolidayHero({ onClick }: { onClick?: (target: "recipient_email" | "reserve") => void }) {
  const c = GIFT_POST_HOLIDAY_COPY;
  return (
    <div data-testid="gift-post-holiday">
      <div className="text-[11px] uppercase tracking-[0.12em] text-[#5b613f]">{c.eyebrow}</div>
      <h1 className="font-serif font-normal text-[30px] sm:text-[40px] lg:text-[clamp(40px,3.6vw,52px)] leading-[1.1] tracking-[-0.025em] text-[#111] mt-2 lg:mt-3">
        {c.headline}
      </h1>
      <p className="text-[14px] lg:text-[15px] leading-[1.55] text-[#625e55] mt-2.5 lg:mt-3">{c.body}</p>
      <a
        href={c.ctaHref}
        onClick={() => onClick?.("recipient_email")}
        data-testid="gift-post-holiday-recipient"
        className="mt-4 inline-flex w-full sm:w-auto items-center justify-center min-h-12 bg-ember hover:bg-ember/90 text-bone px-6 rounded-md text-sm font-medium tracking-wide transition"
      >
        {c.cta}
      </a>
      <div className="mt-6 rounded-md border border-forest/15 bg-white/60 px-4 py-3.5" data-testid="gift-post-holiday-self">
        <p className="font-serif text-[19px] leading-tight text-[#111]">{c.selfLead}</p>
        <p className="text-[13px] leading-snug text-[#625e55] mt-1">{c.selfBody}</p>
        <a
          href={c.selfHref}
          onClick={() => onClick?.("reserve")}
          data-testid="gift-post-holiday-reserve"
          className="mt-2 inline-block text-[13px] font-medium text-forest underline underline-offset-4 decoration-forest/40 hover:decoration-forest"
        >
          {c.selfCta}
        </a>
      </div>
    </div>
  );
}
