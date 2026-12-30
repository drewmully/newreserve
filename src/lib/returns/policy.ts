/**
 * Single source of truth for MyMully return rules (server + client safe:
 * no Node or Firebase imports).
 *
 * Owner decision (Nov 2026): returns are accepted for 30 days counted from
 * DELIVERY, not from the order date. Pro Shop (one-time) orders and
 * subscription box orders (Reserve / quarterly box via Loop) have separate
 * rule sets so the owner can change one without touching the other.
 *
 * Both /api/returns/lookup and /api/returns/create read these rules through
 * `src/lib/returns/eligibility.ts`, and /returns renders its copy from them.
 */

export type OrderReturnType = "pro_shop" | "subscription";

export type ReturnResolution = "refund_original_payment" | "store_credit" | "replacement_or_refund";

/**
 * One step of a resolution schedule: returns requested up to and including
 * `throughDay` days after the window start get `resolution`.
 */
export interface ResolutionStep {
  throughDay: number;
  resolution: ReturnResolution;
}

export interface ReturnRules {
  /** Days after the window start during which a return can be requested. */
  windowDays: number;
  /** What starts the clock. Only "delivered" is supported. */
  windowStart: "delivered";
  /**
   * How the customer is made whole, by how many days after delivery the
   * return is REQUESTED. Ascending `throughDay`; the last step's
   * `throughDay` must equal `windowDays`.
   */
  resolutionSchedule: readonly ResolutionStep[];
  /** Whether the /returns page offers the size-exchange request form. */
  exchangeAllowed: boolean;
  /** Items flagged final sale at purchase are never returnable. */
  finalSaleExcluded: true;
  /** Condition required for every return (shown in /returns copy). */
  condition: "unworn_with_tags";
}

/**
 * Orders placed at or after this moment get the store-credit terms (owner
 * decision, Dec 30 2026). Earlier orders keep LEGACY_RETURN_RULES and the
 * tiered return shipping fee. This is the only place the date is set: page
 * copy, emails and eligibility all derive from it.
 */
export const STORE_CREDIT_POLICY_EFFECTIVE_AT = "2027-01-01T00:00:00-05:00";

export const STORE_CREDIT_POLICY_EFFECTIVE_LABEL = new Date(STORE_CREDIT_POLICY_EFFECTIVE_AT).toLocaleDateString(
  "en-US",
  { year: "numeric", month: "long", day: "numeric", timeZone: "America/New_York" }
);

/** Flat return shipping fee per return request under the store-credit terms. */
export const STORE_CREDIT_RETURN_FEE = 15;

export const RETURN_POLICY_SUMMARY = `Returns are issued as store credit for use at MyMully.com/shop, less a $${STORE_CREDIT_RETURN_FEE} shipping fee. Refunds to your original payment method are reviewed case by case. Damaged, defective or wrong items are replaced or refunded at no cost.`;

export function usesStoreCreditTerms(orderCreatedAt: string): boolean {
  return Date.parse(orderCreatedAt) >= Date.parse(STORE_CREDIT_POLICY_EFFECTIVE_AT);
}

const SHARED_RULES = {
  windowDays: 30,
  windowStart: "delivered",
  exchangeAllowed: true,
  finalSaleExcluded: true,
  condition: "unworn_with_tags",
} as const;

/** Current terms: store credit for the whole window, both order types. */
export const RETURN_RULES: Record<OrderReturnType, ReturnRules> = {
  pro_shop: { ...SHARED_RULES, resolutionSchedule: [{ throughDay: 30, resolution: "store_credit" }] },
  subscription: { ...SHARED_RULES, resolutionSchedule: [{ throughDay: 30, resolution: "store_credit" }] },
};

/** Terms for orders placed before STORE_CREDIT_POLICY_EFFECTIVE_AT. */
export const LEGACY_RETURN_RULES: Record<OrderReturnType, ReturnRules> = {
  // Refund to the original payment method for the whole window.
  pro_shop: { ...SHARED_RULES, resolutionSchedule: [{ throughDay: 30, resolution: "refund_original_payment" }] },
  // Refund within 14 days of delivery, store credit from day 15 through 30.
  subscription: {
    ...SHARED_RULES,
    resolutionSchedule: [
      { throughDay: 14, resolution: "refund_original_payment" },
      { throughDay: 30, resolution: "store_credit" },
    ],
  },
};

export function rulesFor(type: OrderReturnType, orderCreatedAt: string): ReturnRules {
  return (usesStoreCreditTerms(orderCreatedAt) ? RETURN_RULES : LEGACY_RETURN_RULES)[type];
}

export const RESOLUTION_LABELS: Record<ReturnResolution, string> = {
  refund_original_payment: "Refund to original payment",
  store_credit: "Store credit",
  replacement_or_refund: "Replacement or refund",
};

/**
 * When Shopify has no delivery date for a fulfillment (no carrier tracking
 * events, e.g. a hand-entered tracking number), the window starts this many
 * days after the fulfillment was created, as an estimate of transit time.
 */
export const UNKNOWN_DELIVERY_TRANSIT_BUFFER_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Loop / Shopify tags that mark subscription orders (lowercased). */
const SUBSCRIPTION_TAGS = new Set(["subscription first order", "subscription recurring order"]);

/** Legacy box product titles (same signal /returns used for the box flow). */
const BOX_TITLE_RE = /reserve member|back 9/i;

export interface ClassifiableOrder {
  tags: readonly string[];
  lineItems: readonly { title: string; hasSellingPlan: boolean }[];
}

/**
 * Classify an order. Signals, strongest first:
 *  1. Any line item was bought on a Shopify selling plan (subscriptions,
 *     including Loop: Loop renewals and first orders carry the selling plan).
 *  2. Loop's auto tags "Subscription First Order" / "Subscription Recurring
 *     Order" (the same tags orders-paid and the marketing funnel rely on).
 *  3. A box product title ("Reserve Member", "Back 9"), the signal /returns
 *     already used to show the box flow; covers legacy orders.
 * Anything else is a Pro Shop order.
 */
export function classifyOrder(order: ClassifiableOrder): OrderReturnType {
  if (order.lineItems.some((li) => li.hasSellingPlan)) return "subscription";
  if (order.tags.some((t) => SUBSCRIPTION_TAGS.has(t.trim().toLowerCase()))) return "subscription";
  if (order.lineItems.some((li) => BOX_TITLE_RE.test(li.title))) return "subscription";
  return "pro_shop";
}

export interface FulfillmentTiming {
  createdAt: string;
  deliveredAt?: string | null;
}

export interface WindowStart {
  start: Date;
  /** "delivered" when Shopify reported delivery, else "estimated". */
  basis: "delivered" | "estimated";
}

/** Delivery date, or fulfillment date + transit buffer when unknown. */
export function returnWindowStart(f: FulfillmentTiming): WindowStart | null {
  if (f.deliveredAt) {
    const d = new Date(f.deliveredAt);
    if (!Number.isNaN(d.getTime())) return { start: d, basis: "delivered" };
  }
  const created = new Date(f.createdAt);
  if (Number.isNaN(created.getTime())) return null;
  return {
    start: new Date(created.getTime() + UNKNOWN_DELIVERY_TRANSIT_BUFFER_DAYS * DAY_MS),
    basis: "estimated",
  };
}

/** Last moment a return can be requested for this fulfillment. */
export function returnDeadline(f: FulfillmentTiming, rules: ReturnRules): Date | null {
  const ws = returnWindowStart(f);
  if (!ws) return null;
  return new Date(ws.start.getTime() + rules.windowDays * DAY_MS);
}

/** Inclusive: exactly `windowDays` after delivery is still in the window. */
export function isWithinReturnWindow(
  f: FulfillmentTiming,
  rules: ReturnRules,
  now: Date = new Date()
): boolean {
  const deadline = returnDeadline(f, rules);
  return deadline !== null && now.getTime() <= deadline.getTime();
}

export interface ResolutionAt {
  resolution: ReturnResolution;
  /** End of the schedule step that applies now. */
  until: Date;
}

/**
 * Resolution for a return requested `now` against this fulfillment, or null
 * when the window is closed. Inclusive: exactly `throughDay` days after the
 * window start still gets that step (day 14 = refund, day 15 = credit for
 * subscriptions; day 30 open, day 31 closed).
 */
export function resolutionAt(
  f: FulfillmentTiming,
  rules: ReturnRules,
  now: Date = new Date()
): ResolutionAt | null {
  const ws = returnWindowStart(f);
  if (!ws) return null;
  for (const step of rules.resolutionSchedule) {
    if (step.throughDay > rules.windowDays) break;
    const until = new Date(ws.start.getTime() + step.throughDay * DAY_MS);
    if (now.getTime() <= until.getTime()) return { resolution: step.resolution, until };
  }
  return null;
}

export function outsideWindowMessage(rules: ReturnRules): string {
  return `This order is outside our return window (${rules.windowDays} days from delivery). Please email info@mymully.com and we'll take a look.`;
}

/* ── Reasons ── */

/** Labels the UI offers. "Wrong size" is kept for back-compat (old tabs). */
export const RETURN_REASONS = [
  "Too small",
  "Too large",
  "Didn't like the fit",
  "Not as described",
  "Damaged or defective",
  "Wrong item received",
  "Changed my mind",
  "Other",
] as const;

/** Label → Shopify ReturnReason (Admin API 2024-10 enum). */
export const RETURN_REASON_MAP: Record<string, string> = {
  "Too small": "SIZE_TOO_SMALL",
  "Too large": "SIZE_TOO_LARGE",
  // Direction unknown: don't guess. OTHER + customerNote "Wrong size".
  "Wrong size": "OTHER",
  "Didn't like the fit": "UNWANTED",
  "Not as described": "NOT_AS_DESCRIBED",
  "Damaged or defective": "DEFECTIVE",
  "Wrong item received": "WRONG_ITEM",
  "Changed my mind": "UNWANTED",
  Other: "OTHER",
};

export function isAllowedReturnReason(reason: unknown): reason is string {
  return typeof reason === "string" && Object.prototype.hasOwnProperty.call(RETURN_REASON_MAP, reason);
}

/** Reasons that cost the customer nothing under the store-credit terms. */
const NO_COST_REASONS = new Set(["Damaged or defective", "Wrong item received"]);

export function isNoCostReason(reason: string): boolean {
  return NO_COST_REASONS.has(reason);
}

/* ── Return shipping fee ── */

/** Tiered fee, only for orders placed before the store-credit terms. */
export function returnShippingCostByTier(tier: string | null | undefined): number {
  if (tier === "member" || tier === "black") return 0;
  if (tier === "access") return 5.95;
  return 9.95;
}

/**
 * Fee for one return request. Under the store-credit terms it is flat, and
 * waived when every item is damaged, defective or wrong.
 */
export function returnShippingFee(input: {
  orderCreatedAt: string;
  tier: string | null | undefined;
  reasons?: readonly string[];
}): number {
  if (!usesStoreCreditTerms(input.orderCreatedAt)) return returnShippingCostByTier(input.tier);
  if (input.reasons?.length && input.reasons.every(isNoCostReason)) return 0;
  return STORE_CREDIT_RETURN_FEE;
}
