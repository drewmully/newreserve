/**
 * Gift a Season recipient onboarding: E1 (welcome) and E2 (fit check).
 * Pure and client-safe (no Firebase imports) so the cron and tests share the
 * same schedule math. Sends live in giftOnboardingSend.ts.
 *
 * Rule (CMO): the recipient never hears from us before the gift date.
 *
 * E1 welcome: due at the later of the gift date and season 1 delivered.
 *   - Only with a recipient email.
 *   - Skipped entirely when the opt-in gift note is set
 *     (recipient_notice_on) or was sent (recipient_notice_sent_at).
 *   - The only gift date on /lp/gift-season is that opt-in gift note
 *     (cart attribute gift_notify_on -> recipient_notice_on, recipient email
 *     required). gift_deliver_on is the legacy /lp/gift reveal date and is
 *     never read for season gifts. So every gift E1 sends for has no gift
 *     date ("Send now"): E1 goes out when season 1 is delivered.
 *
 * E2 fit check: 3 days after season 1 delivered (never before the gift date,
 * never while E1 is still waiting to go out, and at least 3 days after E1).
 *
 * "Delivered" for season 1, best signal first:
 *   1. first_box_delivered_at: Shopify Fulfillment.deliveredAt on the box 1
 *      order (set when the carrier's tracking reports delivery; read with
 *      read_orders, stamped by the cron).
 *   2. Estimated: box 1 shipped_at (Shopify fulfillment created, from the
 *      fulfillments/create webhook or the #522 reconciler) plus
 *      GIFT_DELIVERY_ESTIMATE_DAYS, the same transit buffer /returns uses
 *      when Shopify has no delivery date.
 * E1 says "delivered" only for (1); for (2) it says "on its way".
 *
 * Both emails send at 7am New York or later, once each, and are not sent
 * once they are more than a few days stale (so switching the flag on never
 * emails every past gift).
 */

import { GIFT_NOTICE_MAX_ATTEMPTS, GIFT_NOTICE_SEND_HOUR, addDaysIso, isIsoDate, newYorkParts, newYorkToday } from "@/lib/gifts/giftRecipientNotice";
import { UNKNOWN_DELIVERY_TRANSIT_BUFFER_DAYS } from "@/lib/returns/policy";

/** Env flag. Anything but "true" means nothing sends. */
export const GIFT_ONBOARDING_FLAG = "GIFT_SEASON_ONBOARDING_EMAILS_ENABLED";

export function giftOnboardingEmailsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env[GIFT_ONBOARDING_FLAG] === "true";
}

/** Days after shipping we assume season 1 arrived when Shopify has no delivery date. */
export const GIFT_DELIVERY_ESTIMATE_DAYS = UNKNOWN_DELIVERY_TRANSIT_BUFFER_DAYS;
/** E2 goes out this many days after season 1 is delivered. */
export const FIT_CHECK_DELAY_DAYS = 3;
/** Don't send E1 more than this many days after it became due. */
export const WELCOME_STALE_DAYS = 14;
/** Don't send E2 more than this many days after it became due. */
export const FIT_CHECK_STALE_DAYS = 7;
export const GIFT_ONBOARDING_MAX_ATTEMPTS = GIFT_NOTICE_MAX_ATTEMPTS;

const DAY_MS = 86_400_000;
/** Stop polling Shopify for a delivery date this long after season 1 shipped. */
export const DELIVERY_LOOKUP_MAX_DAYS = 90;

/** The gift_orders fields the schedule reads. */
export interface GiftOnboardingDocLike {
  gift_kind?: string | null;
  status?: string | null;
  recipient_email?: string | null;
  seasons_total?: number | null;
  recipient_notice_on?: string | null;
  recipient_notice_sent_at?: number | null;
  first_box_shipped_at?: number | null;
  first_box_delivered_at?: number | null;
  box_orders?: Array<{ box_number: number; shipped_at?: number | null; shopify_order_id?: string }> | null;
  recipient_welcome_sent_at?: number | null;
  recipient_welcome_attempts?: number | null;
  recipient_fit_check_sent_at?: number | null;
  recipient_fit_check_attempts?: number | null;
}

export type SeasonOneDelivery =
  | { basis: "delivered"; atMs: number }
  | { basis: "estimated"; atMs: number };

/**
 * Gift date (New York YYYY-MM-DD) or null for "Send now": the opt-in gift
 * note date (recipient_notice_on), the only gift date Gift a Season has.
 */
export function giftDateOf(doc: GiftOnboardingDocLike): string | null {
  return isIsoDate(doc.recipient_notice_on) ? doc.recipient_notice_on : null;
}

/** When box 1 shipped (Shopify fulfillment created), or null. */
export function seasonOneShippedAt(doc: GiftOnboardingDocLike): number | null {
  const box1 = (doc.box_orders ?? []).find((b) => b.box_number === 1);
  return box1?.shipped_at || doc.first_box_shipped_at || null;
}

/**
 * Season 1 delivery as of nowMs: confirmed by Shopify, estimated from the
 * ship date once the transit buffer has passed, or null (not there yet).
 */
export function seasonOneDelivery(doc: GiftOnboardingDocLike, nowMs: number): SeasonOneDelivery | null {
  if (doc.first_box_delivered_at && doc.first_box_delivered_at <= nowMs) {
    return { basis: "delivered", atMs: doc.first_box_delivered_at };
  }
  const shipped = seasonOneShippedAt(doc);
  if (!shipped) return null;
  const est = shipped + GIFT_DELIVERY_ESTIMATE_DAYS * DAY_MS;
  return est <= nowMs ? { basis: "estimated", atMs: est } : null;
}

function liveSeasonGiftWithEmail(doc: GiftOnboardingDocLike): boolean {
  if (doc.gift_kind !== "season") return false;
  if (doc.status === "cancelled" || doc.status === "errored") return false;
  return !!doc.recipient_email && doc.recipient_email.includes("@");
}

function laterDate(a: string, b: string | null): string {
  return b && b > a ? b : a;
}

/** The opt-in gift note replaces E1 (set or already sent). */
export function welcomeReplacedByGiftNote(doc: GiftOnboardingDocLike): boolean {
  return !!doc.recipient_notice_on || !!doc.recipient_notice_sent_at;
}

export type OnboardingDue =
  | { due: true; delivery: SeasonOneDelivery; dueOn: string }
  | { due: false; reason: string };

/** Is E1 due now? */
export function welcomeEmailDue(doc: GiftOnboardingDocLike, nowMs: number): OnboardingDue {
  if (!liveSeasonGiftWithEmail(doc)) return { due: false, reason: "not_eligible" };
  if (welcomeReplacedByGiftNote(doc)) return { due: false, reason: "gift_note" };
  if (doc.recipient_welcome_sent_at) return { due: false, reason: "sent" };
  if ((doc.recipient_welcome_attempts ?? 0) >= GIFT_ONBOARDING_MAX_ATTEMPTS) return { due: false, reason: "max_attempts" };
  const delivery = seasonOneDelivery(doc, nowMs);
  if (!delivery) return { due: false, reason: "not_delivered" };
  const ny = newYorkParts(nowMs);
  const dueOn = laterDate(newYorkToday(delivery.atMs), giftDateOf(doc));
  if (ny.date < dueOn) return { due: false, reason: "before_gift_date" };
  if (ny.date > addDaysIso(dueOn, WELCOME_STALE_DAYS)) return { due: false, reason: "stale" };
  if (ny.hour < GIFT_NOTICE_SEND_HOUR) return { due: false, reason: "before_send_hour" };
  return { due: true, delivery, dueOn };
}

/** Is E2 due now? */
export function fitCheckEmailDue(doc: GiftOnboardingDocLike, nowMs: number): OnboardingDue {
  if (!liveSeasonGiftWithEmail(doc)) return { due: false, reason: "not_eligible" };
  if (doc.recipient_fit_check_sent_at) return { due: false, reason: "sent" };
  if ((doc.recipient_fit_check_attempts ?? 0) >= GIFT_ONBOARDING_MAX_ATTEMPTS) return { due: false, reason: "max_attempts" };
  const delivery = seasonOneDelivery(doc, nowMs);
  if (!delivery) return { due: false, reason: "not_delivered" };
  // Never before the gift date (the opt-in gift note date, when set).
  const giftDate = giftDateOf(doc);
  const dueOn = addDaysIso(laterDate(newYorkToday(delivery.atMs), giftDate), FIT_CHECK_DELAY_DAYS);
  const ny = newYorkParts(nowMs);
  if (ny.date < dueOn) return { due: false, reason: "not_yet" };
  if (ny.date > addDaysIso(dueOn, FIT_CHECK_STALE_DAYS)) return { due: false, reason: "stale" };
  if (ny.hour < GIFT_NOTICE_SEND_HOUR) return { due: false, reason: "before_send_hour" };
  // The welcome goes first: wait while E1 is still due and retrying.
  if (welcomeEmailDue(doc, nowMs).due) return { due: false, reason: "welcome_pending" };
  // And a few days apart, even when E1 went out late.
  if (doc.recipient_welcome_sent_at && ny.date < addDaysIso(newYorkToday(doc.recipient_welcome_sent_at), FIT_CHECK_DELAY_DAYS)) {
    return { due: false, reason: "welcome_too_recent" };
  }
  return { due: true, delivery, dueOn };
}

/** Should the cron ask Shopify whether season 1 was delivered? */
export function needsDeliveryLookup(doc: GiftOnboardingDocLike, nowMs: number): boolean {
  if (!liveSeasonGiftWithEmail(doc)) return false;
  if (doc.first_box_delivered_at) return false;
  const shipped = seasonOneShippedAt(doc);
  if (!shipped) return false;
  // Past every send window: stop asking Shopify.
  if (nowMs - shipped > DELIVERY_LOOKUP_MAX_DAYS * DAY_MS) return false;
  const box1 = (doc.box_orders ?? []).find((b) => b.box_number === 1);
  if (!box1?.shopify_order_id) return false;
  const welcomeOpen = !welcomeReplacedByGiftNote(doc) && !doc.recipient_welcome_sent_at;
  const fitOpen = !doc.recipient_fit_check_sent_at;
  return welcomeOpen || fitOpen;
}
