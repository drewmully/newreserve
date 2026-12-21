/**
 * Christmas cutoff for the gift guide. Client-safe (no Shopify imports) so the
 * per-card restock note can compute against the shopper's clock.
 */

/**
 * Holiday ship-by dates. DREW TO CONFIRM before launch. This object is the
 * only place these dates live; the order-by note, the hero strip, the FAQ,
 * the per-card restock notes and the reminder signup all read from it.
 *
 *   standardOrderBy  Last day to order in-stock pieces for Christmas with
 *                    standard shipping (5 to 7 business days per
 *                    /policies/shipping). Christmas 2026 is a Friday.
 *   restockWeeks     Restocking pieces ship in about this many weeks
 *                    (matches EstShipDate's fallback). Their cutoff is
 *                    standardOrderBy minus this lead time. Copy drops
 *                    that date once it has passed (giftRestockLine).
 */
export const GIFT_SHIP_BY = {
  standardOrderBy: "2026-12-14",
  restockWeeks: 2,
} as const;

export const GIFT_ORDER_BY = GIFT_SHIP_BY.standardOrderBy;
export const GIFT_RESTOCK_WEEKS = GIFT_SHIP_BY.restockWeeks;

const DAY = 24 * 60 * 60 * 1000;
const ORDER_BY_END = new Date(`${GIFT_ORDER_BY}T23:59:59-05:00`).getTime();

function label(ms: number, weekday = true): string {
  return new Date(ms).toLocaleDateString("en-US", {
    ...(weekday ? { weekday: "long" as const } : {}),
    month: "long",
    day: "numeric",
    timeZone: "America/New_York",
  });
}

/** "Monday, December 14" */
export function giftOrderByLabel(): string {
  return label(ORDER_BY_END);
}

export function isPastGiftOrderBy(now: Date = new Date()): boolean {
  return now.getTime() > ORDER_BY_END;
}

/** Last day to order a restocking piece: the order-by date minus its restock lead time. */
export function giftRestockCutoff(weeks: number = GIFT_RESTOCK_WEEKS): number {
  return ORDER_BY_END - weeks * 7 * DAY;
}

/** "Monday, November 30" */
export function giftRestockCutoffLabel(weeks: number = GIFT_RESTOCK_WEEKS): string {
  return label(giftRestockCutoff(weeks));
}

export function giftRestockCutoffShort(weeks: number = GIFT_RESTOCK_WEEKS): string {
  return new Date(giftRestockCutoff(weeks)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
}

/** "Mon, Dec 14" for tight spaces (mobile hero strip). */
export function giftOrderByShort(): string {
  return new Date(ORDER_BY_END).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" });
}

/** "Mon, Nov 30" */
export function giftRestockCutoffShortDay(weeks: number = GIFT_RESTOCK_WEEKS): string {
  return new Date(giftRestockCutoff(weeks)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" });
}

/** "Order in-stock pieces by Mon, Dec 14 for Christmas delivery" (no period). */
export function giftOrderByCopy(): string {
  return `Order in-stock pieces by ${giftOrderByShort()} for Christmas delivery`;
}

export function isPastGiftRestockCutoff(now: Date = new Date(), weeks: number = GIFT_RESTOCK_WEEKS): boolean {
  return now.getTime() > giftRestockCutoff(weeks);
}

/**
 * The Restocking sentence for the cutoff panel and the shipping FAQ. Names
 * the restock cutoff only while it is still ahead; once it has passed, no date.
 */
export function giftRestockLine(now: Date = new Date(), weeks: number = GIFT_RESTOCK_WEEKS): string {
  return isPastGiftRestockCutoff(now, weeks)
    ? `Pieces marked Restocking ship in about ${weeks} weeks and may not arrive by Christmas.`
    : `Pieces marked Restocking ship in about ${weeks} weeks. ${giftRestockCopy(weeks)}`;
}

/** "Order Restocking pieces by Mon, Nov 30 for the best chance by Christmas." */
export function giftRestockCopy(weeks: number = GIFT_RESTOCK_WEEKS): string {
  return `Order Restocking pieces by ${giftRestockCutoffShortDay(weeks)} for the best chance by Christmas.`;
}

/**
 * After the order-by date: a gift you can give now, with no timing promise.
 * Gift a Season sends nothing to the recipient at purchase by default
 * (orders-paid sets deliver_on null, status sizing_collected). The opt-in
 * "Email them a gift note" on the LP emails the recipient on a date the
 * purchaser picks (recipient_notice_on, sent by /api/gifts/scheduled-send),
 * which is not a delivery claim either, so this line adds none.
 */
export const GIFT_POST_CUTOFF_SEASON_LINE = "Give a season of Mully Reserve.";
/**
 * After the order-by date, /lp/gift-season surfaces the opt-in gift note near
 * the top (the hero) so a last-minute buyer finds it before Step 3. No dates,
 * no prices, no delivery claim: the note goes out on the date they pick.
 */
export const GIFT_POST_CUTOFF_NOTIFY_LINE = "Giving it last minute? Email them a gift note on the day you pick.";
/**
 * Gift copy for when the season count is unknown (or 1): no update-sizes
 * claim, since a 1-season gift has no later season to update.
 */
export const GIFT_UNIVERSAL_FIT_LINE = "A Mully stylist picks for their fit, and size exchanges are free.";
export const GIFT_POST_CUTOFF_SEASON_SUB = GIFT_UNIVERSAL_FIT_LINE;

/** End of Christmas Day 2026, US Eastern (midnight ET Dec 26). Internal only, never shown. */
export const GIFT_CHRISTMAS_END = "2026-12-26T05:00:00Z";

/**
 * Between the order-by date and the end of Christmas Day: copy may lead with
 * a gift that doesn't depend on single-piece shipping (Gift a Season). The
 * last-minute and gift-note lines render only inside this window.
 */
export function isPostCutoffGiftWindow(now: Date = new Date()): boolean {
  return isPastGiftOrderBy(now) && now.getTime() < Date.parse(GIFT_CHRISTMAS_END);
}

/**
 * End of Jan 15 2027, US Eastern (midnight ET Jan 16). Internal only, never
 * shown. The post-holiday state runs from GIFT_CHRISTMAS_END to here.
 */
export const GIFT_POST_HOLIDAY_END = "2027-01-16T05:00:00Z";

/**
 * Gift surfaces by date, a pure function of `now` (US Eastern boundaries):
 *   holiday    through Christmas Day: the normal gift lead (and, after the
 *              order-by date, the last-minute and gift-note lines)
 *   post       Dec 26 through Jan 15: recipient first ("Got a Mully gift?"),
 *              self-buyers to Reserve, gift buying below
 *   evergreen  from Jan 16: the normal gift page with no holiday lines
 */
export type GiftHolidayState = "holiday" | "post" | "evergreen";

/** From Dec 26 00:00 ET on, all Christmas lines are retired. */
export function isPastChristmas(now: Date = new Date()): boolean {
  return now.getTime() >= Date.parse(GIFT_CHRISTMAS_END);
}

export function giftHolidayState(now: Date = new Date()): GiftHolidayState {
  const t = now.getTime();
  if (t < Date.parse(GIFT_CHRISTMAS_END)) return "holiday";
  if (t < Date.parse(GIFT_POST_HOLIDAY_END)) return "post";
  return "evergreen";
}

/** ?holiday_state=post|evergreen|holiday preview override; anything else is ignored. */
export function parseGiftHolidayStateParam(v: unknown): GiftHolidayState | null {
  const s = Array.isArray(v) ? v[0] : v;
  return s === "post" || s === "evergreen" || s === "holiday" ? s : null;
}

export function resolveGiftHolidayState(now: Date, param?: unknown): GiftHolidayState {
  return parseGiftHolidayStateParam(param) ?? giftHolidayState(now);
}

/**
 * Post-holiday copy (Dec 26 to Jan 15). No dates, prices, counts, offers or
 * em dashes; "Reserve", never "box". There is no self-serve gift lookup, and
 * the gift-address link goes to the purchaser (sendGifterConfirmation), so
 * most recipients never get a link: sizes come from the giver at checkout.
 * The CTA is a mailto to info@mymully.com (Intercom) to change a size or
 * address. No shipping timeline anywhere in this copy.
 */
export const GIFT_POST_HOLIDAY_COPY = {
  eyebrow: "Got a Mully gift?",
  headline: "Your Reserve is on its way.",
  body: "A Mully stylist picks it in the sizes your giver shared. Need to change a size or address? Email us and we'll update it.",
  cta: "Update my sizes",
  ctaHref: "mailto:info@mymully.com?subject=Update%20my%20Mully%20gift%20sizes",
  selfLead: "New year, new season.",
  selfBody: "Get your own Reserve, picked by a Mully stylist each season.",
  selfCta: "Start your Reserve",
  selfHref: "/#build",
  giftLead: "Giving one?",
} as const;

/** Step 3 gift note toggle sublabel: last-minute framing through Christmas Day only. */
export const GIFT_NOTIFY_TOGGLE_SUB_HOLIDAY = "Giving it last minute? We let them know it's theirs.";
export const GIFT_NOTIFY_TOGGLE_SUB_AFTER = "We email them a gift note on the day you pick.";
export function giftNotifyToggleSub(now: Date): string {
  return isPastChristmas(now) ? GIFT_NOTIFY_TOGGLE_SUB_AFTER : GIFT_NOTIFY_TOGGLE_SUB_HOLIDAY;
}
