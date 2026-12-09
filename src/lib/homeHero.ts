import { isPastGiftOrderBy } from "@/lib/giftGuideDates";
/**
 * Homepage hero test: home_hero_dual.
 *
 * Control is the current "The {Season} Edit" hero. The dual arm shows two
 * equal cards (Shop the edit, Mully Reserve quarterly) so retail and
 * Reserve both have a clear path from the homepage.
 *
 * Server HTML always renders control (the dual markup ships `hidden`), so
 * Googlebot, no-JS visitors and anyone PostHog cannot bucket see the
 * current page. The arm is resolved on the client from the PostHog flag,
 * which is sticky per distinct_id. The resolved arm is stored locally and
 * forwarded as the `ab_home_hero` cart attribute so purchases can be split
 * by arm in the orders-paid webhook.
 *
 * If dual wins: make it the server default, delete the flag, and render the
 * dual headline as the page's <h1> so Google indexes it (same as #355).
 */

export const HOME_HERO_FLAG = "home-hero-dual";

/**
 * Holiday 2026 hero (HomeBfHero): "Black Friday, not here" with Mullybox 2.0
 * and Gift a Season cards. Approved by Drew 2026-11-27. While true it
 * replaces the photo hero and the dual test on "/" only (not /shop).
 * Set false to bring back the seasonal photo hero.
 */
export const HOME_BF_HERO_ACTIVE = false;
/** Auto-off after Cyber Monday: Tue 2026-12-01 11:59pm ET (CMO, 2026-11-27). */
export const HOME_BF_HERO_ENDS_AT = Date.parse("2026-12-02T04:59:00Z");
export function homeBfHeroLive(now: number = Date.now()): boolean {
  return HOME_BF_HERO_ACTIVE && now < HOME_BF_HERO_ENDS_AT;
}
/**
 * Cyber Monday 2026 gift hero (HomeCmHero): 10% off any Gift a Season.
 * Replaces the hero on "/" and "/shop" until endsAt, then each page falls
 * back to what it showed before ("/" the holiday hero, "/shop" the photo
 * hero). Copy lives here so the eyebrow can change without touching layout.
 */
export const CM_GIFT_HERO = {
  active: false,
  eyebrow: "Cyber Monday only",
  headline: "10% off any Gift a Season.",
  sub: "A prepaid golf apparel gift for 1, 2 or 4 seasons, stylist-picked in their sizes. Ends tonight at midnight ET.",
  cta: "Give a season",
  href: "/lp/gift-season",
  tag: "10% off today",
  /** Mon 2026-11-30 11:59pm ET. */
  endsAt: "2026-12-01T04:59:00Z",
} as const;
export function cmGiftHeroLive(now: number = Date.now()): boolean {
  return CM_GIFT_HERO.active && now < Date.parse(CM_GIFT_HERO.endsAt);
}
/**
 * Holiday 2026 gift hero (HomeGiftHero) on "/" and "/shop": Gift a Season
 * and the Gift Guide. Ends itself at the Christmas order-by date
 * (GIFT_ORDER_BY in giftGuideDates.ts). Set false to bring back the photo hero.
 */
export const HOLIDAY_GIFT_HERO_ACTIVE = true;
export function holidayGiftHeroLive(now: Date = new Date()): boolean {
  return HOLIDAY_GIFT_HERO_ACTIVE && !isPastGiftOrderBy(now);
}
/**
 * Mullybox 2.0 hero (HomeMbHero) on "/" and "/shop" (Drew, 2026-12-08).
 * Leads with Mullybox 2.0, Gift a Season is the second card. Wins over the
 * holiday gift hero while true. Set false to bring back the gift hero.
 */
export const MULLYBOX_HERO_ACTIVE = true;
/** Gift guide packshots for the hero card, in order (live photos from Shop All). */
export const HOLIDAY_GIFT_HERO_PICKS = ["olydoe-merino-ponte-vest", "rhone-rise-quarter-zip", "winston-golf-tour-towel", "duckhead-stretch-belt", "olydoe-merino-ponte-quarter-zip", "rhone-voyage-down-vest"] as const;
export const HOME_BF_LETTER_HREF = "/blog/why-were-skipping-black-friday-november-2026";
/**
 * Paused 2026-11-26: everyone gets the photo hero (no swap after load).
 * ?hh=dual still previews the dual arm for QA. Set true to resume bucketing.
 */
export const HOME_HERO_TEST_ACTIVE = false;
export type HomeHeroVariant = "control" | "dual";

/** localStorage key holding the last resolved arm (read at cart time). */
export const HOME_HERO_STORAGE_KEY = "mully_home_hero";
/** Cart attribute key that carries the arm to the Shopify order. */
export const HOME_HERO_CART_ATTR = "ab_home_hero";
/** QA override: ?hh=dual | ?hh=control, ?hh=off clears it. */
export const HOME_HERO_OVERRIDE_PARAM = "hh";

/**
 * Dual-arm headline. SEO / GEO approved the new headline for the variant
 * (2026-11-11). Set to false to keep the current headline inside the dual
 * layout.
 */
export const HOME_HERO_USE_NEW_H1 = true;
export const HOME_HERO_NEW_H1 = "Better golf clothes.";

export function homeHeroHeadline(season: string): string {
  if (HOME_HERO_USE_NEW_H1) return HOME_HERO_NEW_H1;
  return `The ${season.charAt(0).toUpperCase() + season.slice(1)} Edit`;
}

/** Real Shopify packshots, trimmed to the same scale (public/home-hero). */
export const HOME_HERO_SHOP_IMAGES = [
  { src: "/home-hero/ponte-vest.webp", alt: "Olydoe Merino Ponte Vest" },
  { src: "/home-hero/fremont-vest.webp", alt: "Duck Head Fremont Sport Performance Quilted Vest" },
] as const;

export const HOME_HERO_RESERVE_IMAGES = [
  { src: "/home-hero/bristol-sweater.webp", alt: "Quiet Golf Bristol Polo Sweater" },
  { src: "/home-hero/remy-polo.webp", alt: "Quiet Golf Remy Polo" },
  { src: "/home-hero/gold-school-chino.webp", alt: "Duck Head Gold School Chino" },
  { src: "/home-hero/stretch-belt.webp", alt: "Duck Head Stretch Belt" },
] as const;

export function isHomeHeroVariant(value: unknown): value is HomeHeroVariant {
  return value === "control" || value === "dual";
}

/** Formats a Shopify money amount for the hero ("$250", "$249.50"). */
export function formatHeroPrice(amount: string | number | null | undefined): string | null {
  const n = typeof amount === "string" ? Number(amount) : amount;
  if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return null;
  return Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`;
}

/** Last resolved arm, or null. Safe to call during SSR. */
export function readStoredHomeHeroVariant(): HomeHeroVariant | null {
  try {
    if (typeof window === "undefined") return null;
    const v = window.localStorage.getItem(HOME_HERO_STORAGE_KEY);
    return isHomeHeroVariant(v) ? v : null;
  } catch {
    return null;
  }
}

export function storeHomeHeroVariant(variant: HomeHeroVariant): void {
  try {
    window.localStorage.setItem(HOME_HERO_STORAGE_KEY, variant);
  } catch {
    // Storage can be blocked; attribution is best effort.
  }
}
