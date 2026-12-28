/**
 * Spring Reserve pre-season (early sign-up / first look). Client-safe.
 *
 * Gate: the section renders when the pre-season window is open, or on a
 * non-production deploy with ?spring_preview=1. The window opens
 * 2027-01-12 00:00 ET (CMO sign-off) and has no end yet. Setting start to
 * null turns it off. Dates here are internal only and never shown in copy.
 *
 * Copy rules: no dates, prices, offers, cancel terms or shipping timelines,
 * no em dashes, "Reserve" never "box". The brands card names no brands
 * (the Spring buy isn't confirmed). SPRING_BRANDS is the list the live
 * /subscription page names (checked 12/28/2026), kept for reference only.
 */

/** ISO instants (UTC), or null while unconfirmed. end null = open-ended once started. */
export const SPRING_PRESEASON: { start: string | null; end: string | null } = {
  start: "2027-01-12T05:00:00Z", // 2027-01-12 00:00 ET (CMO sign-off, 12/28/2026)
  end: null,
};

export const SPRING_PREVIEW_PARAM = "spring_preview";

/** Signup source on /api/shop/signup (allowlisted in SHOP_SIGNUP_SOURCES). */
export const SPRING_SIGNUP_SOURCE = "spring-preseason";
export const SPRING_SIGNUP_INTEREST = "spring";

export function isSpringPreseasonLive(
  now: Date = new Date(),
  window: { start: string | null; end: string | null } = SPRING_PRESEASON,
): boolean {
  if (!window.start) return false;
  const t = now.getTime();
  const start = Date.parse(window.start);
  if (Number.isNaN(start) || t < start) return false;
  if (window.end) {
    const end = Date.parse(window.end);
    if (!Number.isNaN(end) && t >= end) return false;
  }
  return true;
}

/** True only for ?spring_preview=1 (first value if repeated). */
export function isSpringPreviewParam(search: string | URLSearchParams | null | undefined): boolean {
  if (!search) return false;
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  return params.get(SPRING_PREVIEW_PARAM) === "1";
}

/** The preview param works everywhere except the production deploy. */
export function springPreviewAllowed(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV !== "production";
}

export const SPRING_BRANDS = ["Rhone", "Olydoe", "Duck Head", "Quiet Golf"] as const;

export type SpringCard = { kicker: string; title: string; body: string; image: string; alt: string };

export const SPRING_COPY = {
  kicker: "Spring Reserve",
  headline: "Spring is taking shape.",
  body: "Lighter layers, easy polos and the brands you know, picked by your Mully stylist for warmer rounds.",
  joinCta: "Start your Reserve",
  captureTitle: "Get first look at Spring",
  captureBody: "We'll send you a first look at Spring Reserve.",
  captureButton: "Get first look",
  done: "You're on the list. We'll send you a first look at Spring Reserve.",
  cards: [
    {
      kicker: "Layers",
      title: "Lighter layers",
      body: "Vests and quarter-zips for cool starts that warm up by the turn.",
      image: "/real/tile-apparel.webp",
      alt: "A rust quilted golf vest.",
    },
    {
      kicker: "Polos",
      title: "Polos for warmer rounds",
      body: "Breathable fabrics and fresh spring colors, picked in your size.",
      image: "/real/season-spring.webp",
      alt: "A striped golf polo.",
    },
    {
      kicker: "Brands",
      title: "The brands you know",
      body: "Familiar names from past Reserve seasons, picked for your fit.",
      image: "/real/season-winter.webp",
      alt: "An olive quarter-zip pullover.",
    },
  ] satisfies SpringCard[],
} as const;
