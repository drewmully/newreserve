/**
 * Blog commerce v1: "Shop this story" product rows and intent-matched
 * end-of-post blocks for Journal posts (/blog/<slug>) and the restored
 * archive posts (/blogs/news/<handle>).
 *
 * Server-rendered for every reader (the 2026-11 A/B test was retired and
 * the blocks shipped as the default). Views and clicks are tracked in
 * src/app/blog/commerce/BlogCommerceClient.tsx with variant "live".
 *
 * Rules:
 * - Product handles only. Price, image and availability always come live
 *   from the Shopify Storefront API at render time; sold-out products are
 *   skipped and a failed fetch renders nothing. Preorder sizes show the
 *   shared card's "Restocking · Ships <date>" note, same as /shop.
 * - Lists favor products with sizes that ship now (checked 2026-11-11);
 *   preorder-only picks are kept only where the post is about that item.
 * - Copy follows the Mully editorial voice: short, plain, no em dashes,
 *   no hard-coded prices, no offers.
 */
import type { BlogCategory, BlogSection } from "@/app/blog/posts";
import { isGiftSeason } from "./giftSeason";
import { isPostCutoffGiftWindow } from "./giftGuideDates";
import { GIFT_SEASON_ORDER_BY_RAW, giftSeasonCutoffEndsAt, isPastGiftSeasonCutoff } from "./gifts/giftSeasonConfig";
import { GIFT_POST_CUTOFF_NOTIFY_LINE, isPastGiftOrderBy } from "./giftGuideDates";
import { isRestockOnly } from "./restock";

/** Event `variant` value now that the blocks are the default. */
export const BLOG_COMMERCE_VARIANT = "live";
export type BlogCommerceTemplate = "blog" | "archive";
export type BlogCommerceBlock = "product_row_top" | "product_row_bottom" | "end_block" | "reserve_mid" | "reserve_answer" | "reserve_sticky" | "letter_signup";

/**
 * The money page a post's one primary next step points to (Drew, 2026-12:
 * every editorial post and every Mully Letter issue links to ONE money page).
 * Reserve keys share /subscription and differ only in the heading.
 */
export type MoneyPage =
  | "reserve" | "reserve-club" | "reserve-trip" | "reserve-new-season"
  | "gift-season" | "gifts"
  | "vests" | "quarter-zips"
  | "tops" | "bottoms" | "outerwear" | "gear" | "accessories" | "shop-all";

/** @deprecated Kept as an alias; end blocks are keyed by MoneyPage now. */
export type EndIntent = MoneyPage;

export interface BlogCommerceEntry {
  /** Product handles to show, in order. Added after any /shop/<handle> links in the post. */
  products?: string[];
  /** The post's money page. Overrides the gift keyword and category defaults. */
  intent?: MoneyPage;
  /**
   * s33: money page from the gift guide's order-by date through Christmas Day
   * (isPostCutoffGiftWindow), when the Gift a Season lead has stopped.
   */
  intentAfterGiftCutoff?: MoneyPage;
  /**
   * Render exactly as before and skip the money-page rules (Dec 17 gift
   * lead included). Used for the subscription comparison post, whose CTAs
   * the CRO owns in the Reserve quiz funnel work.
   */
  locked?: boolean;
  /** Mully Reserve block after the 2nd section (blog template only). */
  reserveMid?: boolean;
  /**
   * Reserve CTA in the post's answer box (needs an `answer` override in
   * blogAddenda) and a dismissible sticky Reserve bar on phones that shows
   * once the reader has scrolled past it (s20, blog template only).
   */
  reserveAnswer?: boolean;
}

/** Journal posts (Supabase blog_posts), keyed by slug. */
export const BLOG_COMMERCE: Record<string, BlogCommerceEntry> = {
  // Gift post: Gift a Season while the gift lead runs, then /shop/gifts; rows come from the inline links.
  "last-minute-golf-gifts": {
    intent: "gifts",
    // s33: after the order-by date, Gift a Season stays the one next step through Christmas.
    intentAfterGiftCutoff: "gift-season",
    products: ["olydoe-merino-ponte-vest", "olydoe-merino-ponte-quarter-zip", "technically-golf-nio-half-zip", "olydoe-pima-long-sleeve-polo"],
  },
  // Spring layering guide: Reserve is the sell (one end panel, no mid card); rows come from the inline links.
  "what-to-wear-golfing-in-spring": {
    intent: "reserve",
    products: ["technically-golf-nio-half-zip", "olydoe-merino-ponte-quarter-zip", "olydoe-merino-ponte-vest", "rhone-long-game-jacket"],
  },
  // Subscription comparison: the sell is Reserve itself, so no product rows.
  // Locked: the CRO is changing this post's CTAs in the Reserve quiz funnel PR.
  // s20 (2026-12): answer box CTA, mid-post card and sticky mobile bar, all to /subscription.
  "best-golf-subscription-boxes-2026-compared": { products: [], intent: "reserve", reserveMid: true, reserveAnswer: true, locked: true },
  // Product handles come from the inline links in blogAddenda (s09).
  // Brand comparison: Reserve picks across brands for you.
  "greyson-vs-peter-millar-golf-comparison": {
    intent: "reserve",
  },
  // Apparel how-to: polos and quarter-zips.
  "what-to-wear-private-golf-club-dress-code": {
    intent: "tops",
    products: ["rhone-commuter-polo", "olydoe-merino-ponte-quarter-zip", "olydoe-pima-long-sleeve-polo", "duckhead-classic-fit-gold-school-chino-khaki"],
  },
  // Cost guide; "what serious golfers do instead" is the Reserve sell.
  "private-golf-club-membership-cost-2026": {
    intent: "reserve-club",
    products: ["rhone-commuter-polo", "rhone-back-nine-knit-polo", "olydoe-oxford-pique-polo", "olydoe-merino-ponte-vest"],
  },
  // Apparel how-to: the quarter-zip category page.
  "golf-quarter-zip-vs-hoodie": {
    intent: "quarter-zips",
    products: ["rhone-rise-quarter-zip", "olydoe-merino-ponte-quarter-zip", "technically-golf-nio-half-zip", "sloat-organic-cotton-fleece-hoodie"],
  },
  // Apparel how-to: polos live in Tops.
  "best-golf-polos-2026-quiet-golf-rhone": {
    intent: "tops",
    products: ["quiet-golf-remy-polo-active-pique", "rhone-commuter-polo", "quiet-golf-randolph-polo", "rhone-commuter-flyweight-short-7"],
  },
  // A curated wardrobe each season is what Reserve does.
  "golf-capsule-wardrobe-12-essential-pieces": {
    intent: "reserve",
    products: ["rhone-commuter-polo", "rhone-commuter-flyweight-short-7", "rhone-rise-quarter-zip", "olydoe-merino-ponte-vest"],
  },
  // Belts sit in Accessories, which is mostly restocking: the gift guide for now.
  "best-golf-belt-2026-braided-leather-stretch": {
    intent: "gifts",
    products: ["duckhead-stretch-belt", "technically-golf-tiger-stripe-needlepoint-belt", "duckhead-classic-fit-gold-school-chino-khaki", "winston-golf-tour-towel"],
  },
  // Apparel how-to: shells and layers.
  "best-golf-rain-gear-for-spring-2026": {
    intent: "outerwear",
    products: ["rhone-long-game-jacket", "rhone-rise-quarter-zip", "technically-golf-nio-half-zip", "olydoe-merino-ponte-vest"],
  },
  // Trip packing: Reserve outfits the trip.
  "pinehurst-golf-trip-packing-list-spring-2026": {
    intent: "reserve-trip",
    products: ["rhone-commuter-polo", "rhone-commuter-flyweight-short-7", "rhone-long-game-jacket", "jolly-golf-purist-organizer"],
  },
  // Shop arrivals post: the full Mully Edit.
  "mully-pro-shop-may-2026-refresh": {
    intent: "shop-all",
    products: ["rhone-commuter-polo", "quiet-golf-remy-polo-active-pique", "rhone-back-nine-knit-polo", "rhone-commuter-flyweight-short-7"],
  },
  // Apparel how-to: the outfit starts with the polo.
  "what-to-wear-golf-tournament-spectator-men": {
    intent: "tops",
    products: ["quiet-golf-remy-polo-active-pique", "rhone-commuter-flyweight-short-7", "rhone-rise-quarter-zip", "sloat-organic-cotton-six-panel-hat"],
  },
  // Apparel how-to: layering, vests and shells.
  "major-week-layering-system-golf-2026": {
    intent: "outerwear",
    products: ["olydoe-pima-long-sleeve-polo", "rhone-rise-quarter-zip", "rhone-voyage-down-vest", "rhone-long-game-jacket"],
  },
  // Trip packing: Reserve outfits the trip.
  "golf-trip-carry-on-essentials-2026": {
    intent: "reserve-trip",
    products: ["rhone-commuter-polo", "rhone-commuter-flyweight-short-7", "rhone-rise-quarter-zip", "jolly-golf-purist-organizer"],
  },
  // Apparel how-to: shorts live in Bottoms.
  "best-golf-shorts-2026": {
    intent: "bottoms",
    products: ["rhone-commuter-flyweight-short-7", "rhone-commuter-flyweight-short-9", "quiet-golf-remy-polo-active-pique", "rhone-commuter-polo"],
  },
  // Apparel how-to: pants live in Bottoms.
  "best-golf-pants-2026-rhone-commuter": {
    intent: "bottoms",
    products: ["duckhead-long-drive-performance-five-pocket", "duckhead-classic-fit-gold-school-chino-khaki", "duckhead-stretch-belt", "rhone-commuter-polo"],
  },
  // Apparel how-to: wind layers.
  "best-golf-windbreaker-forresters-windblocker-2026": {
    intent: "outerwear",
    products: ["rhone-long-game-jacket", "technically-golf-nio-half-zip", "rhone-rise-quarter-zip", "duckhead-fremont-sport-performance-quilted-vest-brandy-brown"],
  },
  // The Reserve Edit by name: Reserve outfits the trip.
  "the-reserve-edit-golf-trip-packing-list-2026": {
    intent: "reserve-trip",
    products: ["quiet-golf-remy-polo-active-pique", "rhone-commuter-flyweight-short-7", "rhone-rise-quarter-zip", "jolly-golf-purist-organizer"],
  },
  // Apparel how-to: rain shells.
  "best-golf-rain-jacket-forresters-rainshedder-guide": {
    intent: "outerwear",
    products: ["rhone-long-game-jacket", "rhone-rise-quarter-zip", "rhone-commuter-polo", "olydoe-merino-ponte-vest"],
  },
};

/** Restored archive posts (/blogs/news/<handle>). Golf gloves are not carried. */
export const ARCHIVE_COMMERCE: Record<string, BlogCommerceEntry> = {
  // General golf read: Reserve is the default next step.
  "how-the-official-world-golf-rankings-determine-golfs-top-players-a-deep-dive-into-the-ranking-system": {
    intent: "reserve",
    products: ["rhone-commuter-polo", "olydoe-oxford-pique-polo", "rhone-rise-quarter-zip"],
  },
  // General golf read: Reserve is the default next step.
  "how-is-a-golf-handicap-calculated-the-complete-guide": {
    intent: "reserve",
    products: ["quiet-golf-remy-polo-active-pique", "olydoe-og-supima-hollow-polo", "technically-golf-nio-half-zip"],
  },
  // Swing tip, no apparel angle: Reserve is the default next step.
  "the-fix-heres-how-to-finally-stop-hitting-the-ball-off-the-hosel": {
    intent: "reserve",
    products: ["rhone-approach-tech-polo", "winston-golf-tour-towel", "jolly-golf-purist-organizer", "rhone-commuter-flyweight-short-7"],
  },
  // Buddies trip: Reserve outfits the trip.
  "best-formats-for-golf-trips-with-your-buddies": {
    intent: "reserve-trip",
    products: ["rhone-commuter-polo", "rhone-commuter-flyweight-short-7", "jolly-golf-purist-organizer", "stitch-roller-duffle"],
  },
  // General golf read: Reserve is the default next step.
  "golf-formats-explained-different-ways-to-play-the-game": {
    intent: "reserve",
    products: ["quiet-golf-remy-polo-active-pique", "olydoe-og-supima-hollow-polo", "rhone-commuter-flyweight-short-7", "winston-golf-tour-towel"],
  },
  // Resort trip: Reserve outfits the trip.
  "top-5-golf-resorts-in-michigan": {
    intent: "reserve-trip",
    products: ["rhone-long-game-jacket", "rhone-rise-quarter-zip", "rhone-voyage-down-vest", "stitch-roller-duffle"],
  },
  // Gloves are not carried and Accessories is mostly restocking: the gift guide for now.
  "what-is-a-cadet-glove-size": {
    intent: "gifts",
    products: ["winston-golf-tour-towel", "jolly-golf-purist-organizer", "rhone-approach-tech-polo", "sloat-organic-cotton-six-panel-hat"],
  },
  // Hats sit in Accessories, which is mostly restocking: the gift guide for now.
  "choosing-the-perfect-golf-hat-tips-for-comfort-and-performance": {
    intent: "gifts",
    products: ["sloat-organic-cotton-six-panel-hat", "winston-golf-tour-towel", "jolly-golf-purist-organizer", "rhone-approach-tech-polo"],
  },
  // Gear is mostly restocking: the gift guide for now.
  "5-essential-golf-wearables-every-player-should-know-about": {
    intent: "gifts",
    products: ["rhone-approach-tech-polo", "technically-golf-nio-half-zip", "jolly-golf-purist-organizer"],
  },
  // General golf read: Reserve is the default next step.
  "golf-ball-rollback": {
    intent: "reserve",
    products: ["olydoe-oxford-pique-polo", "rhone-back-nine-knit-polo", "olydoe-merino-ponte-quarter-zip"],
  },
  // Swing tip, no apparel angle: Reserve is the default next step.
  "how-to-properly-transition-from-the-backswing-to-the-downswing": {
    intent: "reserve",
    products: ["rhone-approach-tech-polo", "quiet-golf-remy-polo-active-pique", "rhone-commuter-flyweight-short-7", "winston-golf-tour-towel"],
  },
  // Outing prizes and tee gifts: the gift guide.
  "golf-outing-ideas-35-formats-themes-contests-and-extras-with-a-planning-checklist": {
    intent: "gifts",
    products: ["winston-golf-tour-towel", "jolly-golf-purist-organizer", "rhone-commuter-polo", "sloat-organic-cotton-six-panel-hat"],
  },
};

/** Defaults for posts with no explicit `intent`. */
const CATEGORY_INTENT: Record<BlogCategory, MoneyPage> = {
  Gear: "shop-all",
  Partners: "shop-all",
  Guides: "shop-all",
  Travel: "reserve-trip",
  "The Craft": "reserve-club",
  "Inside the Reserve": "reserve",
  "The Mully Letter": "reserve",
};

const GIFT_SLUG = /(^|-)gifts?(-|$)/;

/** A post's own money page: explicit config, then gift keywords, then category. */
export function endIntentFor(slug: string, category: BlogCategory | null, entry?: BlogCommerceEntry, now: Date = new Date()): MoneyPage {
  if (entry?.intentAfterGiftCutoff && isPostCutoffGiftWindow(now)) return entry.intentAfterGiftCutoff;
  if (entry?.intent) return entry.intent;
  if (GIFT_SLUG.test(slug)) return "gifts";
  return (category && CATEGORY_INTENT[category]) || "shop-all";
}

/**
 * Gift lead: while it runs, every unlocked post and Letter issue leads with
 * Gift a Season instead of its own money page. It runs inside the seasonal
 * window (isGiftSeason, Nov 15 to Dec 24 ET) and:
 * - until the Gift a Season order-by cutoff (NEXT_PUBLIC_GIFT_SEASON_ORDER_BY,
 *   end of day ET), the last day to order for it to arrive by Christmas;
 * - after the cutoff only when GIFT_SEASON_LAST_MINUTE_READY is true.
 * With no valid cutoff configured it never runs. Evaluated on the server at
 * render time; /blog/<slug>?gift_lead=1 previews it.
 */
export const GIFT_LEAD_PAGE: MoneyPage = "gift-season";

/**
 * Flip to true once the last-minute gift path ships (email-the-gift and a
 * gift date), so Gift a Season can keep leading after the order-by cutoff.
 */
export const GIFT_SEASON_LAST_MINUTE_READY: boolean = true; // 2026-12-14: email-the-gift live (#506)

export function isGiftLead(
  now: Date = new Date(),
  cutoffRaw: string = GIFT_SEASON_ORDER_BY_RAW,
  lastMinuteReady: boolean = GIFT_SEASON_LAST_MINUTE_READY,
): boolean {
  if (!isGiftSeason(now) || giftSeasonCutoffEndsAt(cutoffRaw) === null) return false;
  return !isPastGiftSeasonCutoff(now.getTime(), cutoffRaw) || lastMinuteReady;
}

/**
 * s38 new-season lead: from Dec 26 00:00 ET through Jan 15 end of day ET,
 * every unlocked post and Letter issue leads with a "new year, new season"
 * Mully Reserve panel (/subscription) instead of its own money page. Locked
 * posts keep their own panel. Date-gated in code (no env var); evaluated on
 * the server at render time; /blog/<slug>?new_season_lead=1 previews it.
 * The gift lead wins if both are ever true (it ends Dec 24 ET).
 */
export const NEW_SEASON_LEAD_PAGE: MoneyPage = "reserve-new-season";
/** 2026-12-26 00:00 ET (EST, UTC-5). */
export const NEW_SEASON_LEAD_START = "2026-12-26T05:00:00Z";
/** 2027-01-16 00:00 ET: the lead runs through the end of Jan 15 ET. */
export const NEW_SEASON_LEAD_END = "2027-01-16T05:00:00Z";

export function isNewSeasonLead(now: Date = new Date()): boolean {
  const t = now.getTime();
  return t >= Date.parse(NEW_SEASON_LEAD_START) && t < Date.parse(NEW_SEASON_LEAD_END);
}

export function isGiftPage(page: MoneyPage): boolean {
  return page === "gift-season" || page === "gifts";
}

/**
 * The one primary next step for a post or Letter issue. `giftLead` comes
 * from isGiftLead() and `newSeasonLead` from isNewSeasonLead() (or preview
 * overrides); locked posts ignore both, and the gift lead wins.
 */
export function primaryMoneyPage(page: MoneyPage, opts: { giftLead: boolean; newSeasonLead?: boolean; locked?: boolean }): MoneyPage {
  if (opts.locked) return page;
  if (opts.giftLead) return GIFT_LEAD_PAGE;
  return opts.newSeasonLead ? NEW_SEASON_LEAD_PAGE : page;
}

/**
 * Gift posts (own money page is a gift page) drop Restocking cards from their
 * product rows after the gift guide's order-by date, through Dec 24 ET, so a
 * restock ship timeline never sits on a last-minute gift read. A row left
 * empty is hidden (ProductRow renders nothing for []). `now` defaults to the
 * render time; /blog/<slug>?gift_cutoff=1 previews it.
 */
export function dropsRestockingCards(ownPage: MoneyPage, now: Date = new Date(), forcePastCutoff = false): boolean {
  if (!isGiftPage(ownPage)) return false;
  return forcePastCutoff || (isPastGiftOrderBy(now) && isGiftSeason(now));
}

/** The products left once Restocking cards drop (same check the card uses for its label). */
export function withoutRestocking<T extends { variants: Parameters<typeof isRestockOnly>[0] }>(products: T[], drop: boolean): T[] {
  return drop ? products.filter(p => !isRestockOnly(p.variants)) : products;
}

/** Shop category targets render after the bottom product row; Reserve and gift panels sit before it. */
export function isShopPage(page: MoneyPage): boolean {
  return !page.startsWith("reserve") && !isGiftPage(page);
}

// /shop/gifts is the gift guide hub, not a product handle.
const SHOP_LINK = /\]\(\/shop\/(?!gifts\))([a-z0-9][a-z0-9-]*)\)/g;

/** Product handles linked inline as [label](/shop/<handle>), in order. */
export function linkedProductHandles(sections: BlogSection[]): string[] {
  const out: string[] = [];
  for (const s of sections) for (const p of s.paragraphs) for (const m of p.matchAll(SHOP_LINK)) out.push(m[1]);
  return out;
}

/** Linked handles first, then configured ones, de-duplicated. */
export function productHandlesFor(sections: BlogSection[], entry?: BlogCommerceEntry): string[] {
  return [...new Set([...linkedProductHandles(sections), ...(entry?.products ?? [])])];
}

export const ROW_TOP_MAX = 4;
export const ROW_BOTTOM_MAX = 4;

/** Bottom row prefers products the top row did not show, then fills. */
export function splitRows<T extends { slug: string }>(products: T[]): { top: T[]; bottom: T[] } {
  const top = products.slice(0, ROW_TOP_MAX);
  const rest = products.slice(ROW_TOP_MAX);
  const bottom = rest.length >= 3 ? rest.slice(0, ROW_BOTTOM_MAX) : [...rest, ...top].slice(0, ROW_BOTTOM_MAX);
  return { top, bottom };
}

/**
 * Gift-cutoff rows (dropsRestockingCards): the bottom row shows only cards the
 * top row did not, and is hidden (empty) rather than repeating the top row.
 * Everywhere else splitRows' refill behaviour stays as is.
 */
export function splitRowsNoRepeat<T extends { slug: string }>(products: T[]): { top: T[]; bottom: T[] } {
  const { top } = splitRows(products);
  const shown = new Set(top.map(p => p.slug));
  return { top, bottom: products.filter(p => !shown.has(p.slug)).slice(0, ROW_BOTTOM_MAX) };
}

/* ─── Copy ──────────────────────────────────────────────────────────────── */

export const ROW_COPY = {
  top: "Shop this story",
  bottom: "Shop the pieces",
};

export interface CtaCopy { eyebrow: string; heading: string; body: string; cta: string; href: string }

// Reserve is quarterly: one curated shipment each season. Never "box" here.
// Headings and bodies say different things: the general heading carries the
// quarterly line; the club and trip bodies open with it instead.
const RESERVE_HOW = "Take a short style quiz on fit, sizing and the brands you already wear. A stylist picks every piece, and your fit is confirmed before anything ships.";
const RESERVE_QUARTERLY = "Mully Reserve is one curated shipment each season.";
const RESERVE_CTA = "See how Mully Reserve works";
const SHOP_EYEBROW = "Shop Mully";

/** Copy and destination for every money page. */
export const END_COPY: Record<MoneyPage, CtaCopy> = {
  reserve: {
    eyebrow: "Mully Reserve",
    heading: "One curated shipment each season, picked for your fit.",
    body: RESERVE_HOW, cta: RESERVE_CTA, href: "/subscription",
  },
  "reserve-club": {
    eyebrow: "Mully Reserve",
    heading: "Dressed for your club, one season at a time.",
    body: `${RESERVE_QUARTERLY} ${RESERVE_HOW}`, cta: RESERVE_CTA, href: "/subscription",
  },
  "reserve-trip": {
    eyebrow: "Mully Reserve",
    heading: "Packed for the next trip, one season at a time.",
    body: `${RESERVE_QUARTERLY} ${RESERVE_HOW}`, cta: RESERVE_CTA, href: "/subscription",
  },
  // s38 new-season lead (Dec 26 to Jan 15 ET). CRO mobile copy (2026-12-21);
  // "quarterly golf clothing subscription" per the CMO. No prices or dates.
  "reserve-new-season": {
    eyebrow: "Mully Reserve",
    heading: "New year, new season.",
    body: "Let a Mully stylist pick your golf wardrobe for the season ahead. Mully Reserve is a quarterly golf clothing subscription, and size exchanges are free.",
    cta: RESERVE_CTA, href: "/subscription",
  },
  // Gift a Season claims, matching /lp/gift-season: stylist-picked in the
  // sizes the giver picks, paid once, never renews, free size exchanges
  // (matches LP). No shipping timelines.
  "gift-season": {
    eyebrow: "Gift a Season",
    heading: "Give him a season of Mully Reserve.",
    body: "A Mully stylist picks for their fit, and size exchanges are free. You pay once, and it never renews.",
    cta: "Give a season",
    href: "/lp/gift-season",
  },
  gifts: {
    eyebrow: "Golf gifts",
    heading: "Golf gifts for men, picked by Mully.",
    body: "Pieces from the Mully shop, sorted by price so you can start with your budget.",
    cta: "Shop golf gifts",
    href: "/shop/gifts",
  },
  vests: {
    eyebrow: SHOP_EYEBROW,
    heading: "Golf vests, picked by Mully.",
    body: "The layer that keeps your core warm and leaves your arms free to swing.",
    cta: "Shop golf vests",
    href: "/shop/vests",
  },
  "quarter-zips": {
    eyebrow: SHOP_EYEBROW,
    heading: "Golf quarter-zips, picked by Mully.",
    body: "The one layer that works on the first tee and at the bar after.",
    cta: "Shop quarter-zips",
    href: "/shop/quarter-zips",
  },
  tops: {
    eyebrow: SHOP_EYEBROW,
    heading: "Polos and quarter-zips, picked by Mully.",
    body: "Tops that hold up through a full swing and still look right in the clubhouse.",
    cta: "Shop tops",
    href: "/shop/collection/shop-tops",
  },
  bottoms: {
    eyebrow: SHOP_EYEBROW,
    heading: "Pants and shorts, picked by Mully.",
    body: "Cut for a full swing. Sits right at the bar.",
    cta: "Shop bottoms",
    href: "/shop/collection/shop-bottoms",
  },
  outerwear: {
    eyebrow: SHOP_EYEBROW,
    heading: "Vests, pullovers and shells, picked by Mully.",
    body: "Stay warm during the frost delay and dry on the back nine.",
    cta: "Shop outerwear",
    href: "/shop/collection/shop-outerwear",
  },
  gear: {
    eyebrow: SHOP_EYEBROW,
    heading: "Towels, belts and carry, picked by Mully.",
    body: "The finishing pieces for your round and your weekend.",
    cta: "Shop gear",
    href: "/shop/collection/shop-gear",
  },
  accessories: {
    eyebrow: SHOP_EYEBROW,
    heading: "Hats, belts and the small stuff, picked by Mully.",
    body: "The pieces you notice in the pro shop.",
    cta: "Shop accessories",
    href: "/shop/collection/shop-accessories",
  },
  "shop-all": {
    eyebrow: SHOP_EYEBROW,
    heading: "The Mully Edit.",
    body: "Golf apparel and accessories worth owning, picked by Mully.",
    cta: "Shop the Mully Edit",
    href: "/shop/collection/shop-all",
  },
};

/**
 * Copy the locked subscription comparison post keeps, unchanged, until the
 * CRO's Reserve quiz funnel PR replaces it.
 */
export const LOCKED_RESERVE_END_COPY: CtaCopy = {
  eyebrow: "Mully Reserve",
  heading: "A stylist-picked outfit, matched to your fit.",
  body: "Take a short style quiz on fit, sizing and the brands you already wear. A stylist picks every piece, and your fit is confirmed before anything ships.",
  cta: "See how Mully Reserve works",
  href: "/subscription",
};

/** End-block copy for a resolved primary money page. */
/**
 * Gift a Season panel body with the opt-in gift note line appended once the
 * gift guide's order-by date has passed (s36, evaluated at render time; both
 * blog routes are force-dynamic) and through Christmas Day only
 * (isPostCutoffGiftWindow). Before the cutoff and from Dec 26 00:00 ET the
 * body is unchanged.
 * Never appended twice, whatever the base body says.
 */
export function giftSeasonPanelBody(body: string, now: Date = new Date()): string {
  if (!isPostCutoffGiftWindow(now) || body.includes(GIFT_POST_CUTOFF_NOTIFY_LINE)) return body;
  return `${body} ${GIFT_POST_CUTOFF_NOTIFY_LINE}`;
}

export function endCopyFor(page: MoneyPage, locked = false, now: Date = new Date()): CtaCopy {
  if (locked && page === "reserve") return LOCKED_RESERVE_END_COPY;
  const copy = END_COPY[page];
  if (page !== "gift-season") return copy;
  return { ...copy, body: giftSeasonPanelBody(copy.body, now) };
}

export const RESERVE_MID_COPY: CtaCopy = {
  eyebrow: "Mully Reserve",
  heading: "Picked by a stylist. Fit to you.",
  body: "Reserve starts with a short style quiz on fit and the brands you already wear. Your fit is confirmed before anything ships.",
  cta: "Take the style quiz",
  href: "/subscription",
};

/**
 * s20 placements, each tracked with its own `placement` on blog_cta_viewed
 * and blog_cta_clicked: answer_box, mid_post (the Reserve card above) and
 * sticky_mobile.
 */
export const RESERVE_ANSWER_CTA = { cta: "Take the style quiz", href: "/subscription" };

export const RESERVE_STICKY_COPY = {
  eyebrow: "Mully Reserve",
  body: "Stylist-picked, fit to you, each quarter.",
  cta: "Take the style quiz",
  href: "/subscription",
};
