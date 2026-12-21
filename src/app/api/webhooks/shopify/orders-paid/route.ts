/**
 * POST /api/webhooks/shopify/orders-paid
 *
 * Shopify webhook: orders/paid
 * Verifies the HMAC signature, then fires a "purchase" event
 * through the analytics + KPI pipeline.
 *
 * Required env vars:
 *   SHOPIFY_WEBHOOK_SECRET — the secret set on the webhook in Shopify admin
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyShopifyHmac } from "@/lib/events/verify";
import { mirrorLegacyShopifyDelivery } from "@/lib/events/ingest";
import { recordSourceSessionPaid } from "@/lib/analytics/journeySourceSessionPaid";
import type { QueryDocumentSnapshot } from "firebase-admin/firestore";
import {
  CHECKOUT_UID_ATTRIBUTE,
  normalizeAccountEmail,
  verifyCheckoutUid,
} from "@/lib/checkoutIdentity";
import { randomUUID } from "crypto";
import { dispatchAnalyticsEvent } from "@/app/api/_lib/analytics";
import { getClientIp } from "@/app/api/_lib/clientIp";
import {
  persistAnalyticsEvent,
  aggregateKpiDaily,
} from "@/app/api/_lib/kpiReporting";
import { adminDb, adminAuth } from "@/lib/firebase-admin";
import { REPLY_TO, sendPlainText } from "@/lib/email/resend";
import { resolveMemberTierFromVariantId } from "@/lib/membershipConfig";
import { takeAShotRedemption } from "@/lib/takeAShot/redemption";
import { outfitMembershipFromPaidOrder } from "@/lib/shopifyOutfitMembership";
import {
  startFlow,
  completeSequence,
  type EmailFlow,
} from "@/lib/email/sequences";
import { markProfilesConvertedByEmail } from "@/lib/styleProfiles/admin";
import {
  isGiftOrder,
  readGiftAttribute,
  createGiftOrderDoc,
  createSizingToken,
  getSeasonGiftsByRecipientEmail,
  patchGiftOrder,
  getGiftOrderById,
  getGiftOrderByToken,
} from "@/lib/gifts/giftOrder";
import {
  GIFT_SEASON_ATTR,
  addressFromShopify,
  formatGiftAddress,
  isGiftSeasonChildOrder,
  parseShipMode,
  seasonCountFromLineItems,
} from "@/lib/gifts/giftSeason";
import { isGiftSizesIncomplete, isSizingComplete, missingOptionalSizing, sanitizeSizing } from "@/lib/gifts/giftSizing";
import { readGiftSeasonOrderData } from "@/lib/gifts/giftSeasonOrderData";
import {
  captureGiftSeasonEvent,
  giftEventProps,
  mirrorGiftSeasonToSupabase,
  syncSizesIncompleteTag,
} from "@/lib/gifts/giftSeasonServer";
import {
  buildGifterConfirmationSubject,
  buildGifterConfirmationText,
} from "@/lib/email/templates/giftSeasonEmails";
import {
  claimFoundingHundred,
  FOUNDING_100_CART_ATTR_KEY,
  getFoundingHundredVariantGid,
} from "@/lib/foundingHundred";
import { processSponsorship } from "@/app/api/_lib/sponsorship";
import { getSupabaseService } from "@/app/api/_lib/supabaseService";
import { provisionPaidMemberFromLoop } from "@/app/api/_lib/provisionPaidMember";
import { handleMullyAccessPaidOrder, removeMullyAccessTag } from "@/app/api/_lib/mullyAccessJoin";
import { shopifyGraphQL } from "@/app/api/_lib/shopifyAdmin";
import {
  isStylegameOrder,
  linkOrderToLead,
  recordLeadLoopPause,
} from "@/lib/stylegame/lead";
import { captureStylegameEvent } from "@/lib/stylegame/analytics";
import {
  getLoopRawSubscriptions,
  updateLoopSubscriptionNextBillingDate,
} from "@/app/api/_lib/loopAdmin";

const STYLEGAME_PAUSE_DAYS = 60;
// Numeric Shopify variant id of Reserve Member Quarterly ($250).
// The Style Game selling plan is attached to this variant — any active Loop
// subscription for the buyer on this variant IS the subscription we just
// created via the /api/stylegame/checkout cart. Matching by variant avoids
// depending on Loop returning `sellingPlanShopifyId` on the raw sub payload.
const STYLEGAME_VARIANT_NUMERIC_ID = 47601025122496;

/**
 * Allowed values of the `discover_tier` cart attribute set by /lp/discover.
 * Any other value is ignored and no tag / note is written. Keep this list
 * in sync with TIERS in src/app/lp/discover/DiscoverLPClient.tsx.
 *
 * label is the human-readable edit name shown to warehouse pickers in the
 * order note prepend. Do NOT change casing without briefing warehouse ops.
 */
const DISCOVER_TIERS: Record<string, { label: string }> = {
  discovery: { label: "Discovery" },
  signature: { label: "Signature Preview" },
  reserve: { label: "Reserve Collection" },
};

/**
 * Extracts the numeric variant id from the rangefinder variant GID env var,
 * or returns null if not configured.
 */
function getFoundingHundredVariantNumericId(): number | null {
  const gid = getFoundingHundredVariantGid();
  if (!gid) return null;
  const match = gid.match(/(\d+)$/);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isFinite(n) ? n : null;
}

async function triggerEmailFlow(
  uid: string,
  email: string,
  firstName: string | null,
  flow: EmailFlow
): Promise<void> {
  try {
    await startFlow(uid, email, firstName, flow);
    console.log(`[orders-paid] email flow=${flow} started for uid=${uid}`);
  } catch (err) {
    console.error("[orders-paid] email flow trigger failed:", err);
  }
}

// ─── HMAC verification ────────────────────────────────────────────────────────


async function isDuplicateWebhook(request: NextRequest): Promise<boolean> {
  const webhookId = request.headers.get("x-shopify-webhook-id");
  if (!webhookId) return false;

  const dedupeKey = `shopify-orders-paid:${webhookId}`;
  const ref = adminDb.collection("webhook_receipts").doc(dedupeKey);

  try {
    const existing = await ref.get();
    if (existing.exists) return true;

    await ref.set({
      webhook_id: webhookId,
      topic: request.headers.get("x-shopify-topic") ?? "orders/paid",
      provider: "shopify",
      received_at: Date.now(),
    });
  } catch (err) {
    // Non-fatal: if dedupe storage is unavailable, continue processing.
    console.error("[orders-paid] webhook dedupe check failed:", err);
  }

  return false;
}

// ─── Tier resolution ──────────────────────────────────────────────────────────

type MemberTier = "free" | "access" | "member" | "black";
type UserDocSnapshot = QueryDocumentSnapshot<Record<string, unknown>>;

function resolveTierFromLineItems(
  lineItems: { variant_id: number | null }[]
): MemberTier | null {
  for (const item of lineItems) {
    const tier = resolveMemberTierFromVariantId(item.variant_id);
    if (tier) return tier;
  }
  return null;
}

async function findFirstUserByField(
  field: "shopify_customer_id" | "email",
  value?: string | null
): Promise<UserDocSnapshot | null> {
  if (!value) return null;

  const snap = await adminDb
    .collection("users")
    .where(field, "==", value)
    .limit(1)
    .get();

  return snap.empty ? null : (snap.docs[0] as UserDocSnapshot);
}

function getShopifyCustomerIdCandidates(customerId?: string): string[] {
  if (!customerId) return [];

  const trimmed = customerId.trim();
  if (!trimmed) return [];

  const numericId = trimmed.match(/(\d+)$/)?.[1] ?? trimmed;
  const gid = `gid://shopify/Customer/${numericId}`;

  return Array.from(new Set([trimmed, numericId, gid]));
}

/**
 * Finds the MyMully account for a paid order, most specific signal first:
 *   1. `_mully_uid_token` cart attribute, HMAC-verified (signed-in checkout)
 *   2. Shopify customer id already linked on a user doc
 *   3. Email, lowercased (how start-account / check-email / Firebase store it)
 *   4. Email exactly as Shopify sent it (legacy docs stored in mixed case)
 */
async function resolvePurchaseUserDoc(
  shopifyCustomerId?: string,
  email?: string,
  signedUid?: string | null
): Promise<UserDocSnapshot | null> {
  if (signedUid) {
    const snap = await adminDb.collection("users").doc(signedUid).get();
    if (snap.exists) return snap as unknown as UserDocSnapshot;
  }

  for (const candidate of getShopifyCustomerIdCandidates(shopifyCustomerId)) {
    const userDoc = await findFirstUserByField("shopify_customer_id", candidate);
    if (userDoc) return userDoc;
  }

  const trimmed = email?.trim();
  const lower = normalizeAccountEmail(trimmed);
  const byLower = await findFirstUserByField("email", lower);
  if (byLower) return byLower;
  if (trimmed && trimmed !== lower) {
    return (await findFirstUserByField("email", trimmed)) ?? null;
  }
  return null;
}

function signedUidFromOrder(order: { note_attributes?: Array<{ name: string; value: string }> | null }): string | null {
  const raw = order.note_attributes?.find((a) => a.name === CHECKOUT_UID_ATTRIBUTE)?.value;
  if (!raw) return null;
  const uid = verifyCheckoutUid(raw);
  if (!uid) console.warn("[orders-paid] ignoring invalid or expired checkout uid attribute");
  return uid;
}

// ─── Shopify order shape (minimal) ───────────────────────────────────────────

interface ShopifyLineItem {
  id: number;
  title: string;
  quantity: number;
  price: string;
  sku: string | null;
  variant_id: number | null;
  product_id: number | null;
  vendor: string | null;
  fulfillment_status: string | null;
  requires_shipping: boolean;
  taxable: boolean;
  total_discount: string;
  /** Survey/custom attributes from the purchase flow */
  properties: Array<{ name: string; value: string }> | null;
}

interface ShopifyOrder {
  id: number;
  order_number: number;
  name: string;
  email: string | null;
  phone: string | null;
  total_price: string;
  subtotal_price: string;
  total_tax: string;
  total_shipping_price_set?: { shop_money?: { amount?: string } } | null;
  total_discounts: string;
  currency: string;
  financial_status: string | null;
  fulfillment_status: string | null;
  created_at: string;
  processed_at: string | null;
  cancelled_at: string | null;
  source_name: string | null;
  note: string | null;
  discount_codes: Array<{ code: string }> | null;
  tags: string;
  browser_ip?: string | null;
  client_details?: {
    browser_ip?: string | null;
    user_agent?: string | null;
  } | null;
  customer?: {
    id: number;
    email: string | null;
    first_name?: string | null;
    /**
     * Total number of orders the customer has placed on the store.
     * Shopify webhooks populate this on the customer sub-object.
     * We use === 1 as the source of truth for "first purchase" — it is
     * more reliable than deriving from our own Firestore tier_paid_at
     * because tier_paid_at can be reset on churn, incorrectly marking
     * a resubscribe as a new signup.
     */
    orders_count?: number | null;
  };
  shipping_address?: {
    city?: string | null;
    province?: string | null;
    country?: string | null;
    // Full address fields (Gift a Season copies them for seasons 2..N).
    first_name?: string | null;
    last_name?: string | null;
    address1?: string | null;
    address2?: string | null;
    zip?: string | null;
    province_code?: string | null;
    country_code?: string | null;
    phone?: string | null;
  } | null;
  billing_address?: {
    city?: string | null;
    province?: string | null;
    country?: string | null;
  } | null;
  shipping_lines?: Array<{ title?: string | null }> | null;
  line_items: ShopifyLineItem[];
  /** Shopify carries cart attributes here on the order. */
  note_attributes?: Array<{ name: string; value: string }>;
}

// ─── Supabase persistence ─────────────────────────────────────────────────────

/**
 * Upserts the order and all its line items into Supabase.
 * Runs after the webhook response is queued — non-fatal, never blocks 200.
 *
 * Line item `properties` array is flattened into a { key: value } JSONB
 * object, matching the shape the backfill cron uses for customAttributes.
 * This is what stg_shopify__customer_sizes reads for sizing data.
 */
async function persistOrderToSupabase(order: ShopifyOrder): Promise<void> {
  try {
    const sb = getSupabaseService();
    const isSub = /subscription/i.test(order.tags ?? "");
    const discountCode =
      order.discount_codes?.[0]?.code ??
      (order.note_attributes?.find((a) => a.name === "discount_code")?.value ?? null);

    // ── Upsert order row ──────────────────────────────────────────────────
    const { error: orderErr } = await sb.from("orders").upsert(
      {
        id: order.id,
        name: order.name,
        email: order.email ?? null,
        financial_status: order.financial_status ?? null,
        fulfillment_status: order.fulfillment_status ?? null,
        total: order.total_price,
        subtotal: order.subtotal_price ?? null,
        shipping_amount:
          order.total_shipping_price_set?.shop_money?.amount ?? null,
        taxes: order.total_tax ?? null,
        discount_code: discountCode,
        discount_amount: order.total_discounts ?? null,
        refunded_amount: 0,
        currency: order.currency,
        shipping_method: order.shipping_lines?.[0]?.title ?? null,
        tags: order.tags || null,
        source: order.source_name ?? null,
        risk_level: null,
        notes: order.note ?? null,
        cancelled_at: order.cancelled_at ?? null,
        paid_at: order.processed_at ?? null,
        fulfilled_at: null,
        created_at: order.created_at,
        is_subscription: isSub,
        shipping_city: order.shipping_address?.city ?? null,
        shipping_province: order.shipping_address?.province ?? null,
        shipping_country: order.shipping_address?.country ?? null,
        billing_city: order.billing_address?.city ?? null,
        billing_province: order.billing_address?.province ?? null,
        billing_country: order.billing_address?.country ?? null,
      },
      { onConflict: "id" }
    );

    if (orderErr) {
      console.error("[orders-paid] supabase order upsert failed:", orderErr.message);
      return;
    }

    // ── Upsert line items ─────────────────────────────────────────────────
    if (!order.line_items?.length) return;

    const lineRows = order.line_items.map((li) => {
      // Flatten properties array → { key: value } JSONB
      const props: Record<string, string | null> = {};
      for (const p of li.properties ?? []) {
        if (p && typeof p.name === "string") props[p.name] = p.value ?? null;
      }

      return {
        order_id: order.id,
        // Shopify REST webhook uses numeric line item id; use gid-style for
        // consistency with the backfill which uses the GraphQL Admin API.
        // Both are unique per line item so either works as the conflict key.
        shopify_line_id: `gid://shopify/LineItem/${li.id}`,
        product_id: li.product_id ? String(li.product_id) : null,
        variant_id: li.variant_id ? String(li.variant_id) : null,
        variant_title: null,
        product_type: null,
        sku: li.sku ?? null,
        title: li.title ?? null,
        vendor: li.vendor ?? null,
        quantity: li.quantity ?? 0,
        price: li.price ?? null,
        total_discount: li.total_discount ?? null,
        fulfillment_status: li.fulfillment_status ?? null,
        requires_shipping: li.requires_shipping ?? null,
        selling_plan_id: null,
        selling_plan_name: null,
        taxable: li.taxable ?? null,
        properties: Object.keys(props).length > 0 ? props : null,
        raw: li,
      };
    });

    const { error: liErr } = await sb
      .from("order_line_items")
      .upsert(lineRows, { onConflict: "shopify_line_id" });

    if (liErr) {
      console.error("[orders-paid] supabase line_items upsert failed:", liErr.message);
      return;
    }

    console.log(
      `[orders-paid] supabase persisted order=${order.id} line_items=${lineRows.length}`
    );
  } catch (err) {
    // Never let a Supabase write failure affect the webhook 200 response.
    console.error("[orders-paid] supabase persist threw:", err);
  }
}

// ─── Gift a Season ────────────────────────────────────────────────────────────

function siteOrigin(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "https://mymully.com";
}

/**
 * Creates the gift_orders doc for a prepaid season gift (box 1 = this paid
 * order) and fires gift_season_purchased. No reveal: sizing came in at
 * purchase, so season 1 ships right away. No Shopify order mutations (the
 * production token has no write_orders); ops finds gift parents by SKU and
 * reads sizing from the line item properties. Re-delivery safe: an existing
 * doc is left alone.
 */
async function persistGiftSeasonOrder(
  order: ShopifyOrder,
  input: {
    seasons: number;
    purchaserEmail: string;
    shopifyCustomerId: string | null;
    value: number;
  }
): Promise<void> {
  const id = String(order.id);
  if (await getGiftOrderById(id)) return;

  const g = readGiftSeasonOrderData(order);
  // The client generates the gift link token so the confirmation page can
  // find this doc. Reject odd shapes and collisions; mint our own instead.
  let token = g.token && /^[A-Za-z0-9_-]{24,64}$/.test(g.token) ? g.token : null;
  if (token && (await getGiftOrderByToken(token))) token = null;
  const sizingToken = token ?? createSizingToken();

  const parentAddress = addressFromShopify(order.shipping_address ?? null);
  const shipToRecipient = g.shipMode === "to_recipient";
  const sizingComplete = isSizingComplete(g.sizing);
  // Ops flag: any size blank, optional ones included.
  const sizesIncomplete = isGiftSizesIncomplete(g.sizing);
  const now = Date.now();
  const doc = {
    shopify_order_id: id,
    shopify_order_number: String(order.order_number),
    shopify_customer_id: input.shopifyCustomerId,
    purchaser_email: input.purchaserEmail,
    purchaser_first_name: order.customer?.first_name ?? null,
    recipient_email: g.recipientEmail,
    recipient_first_name: g.recipientName,
    gift_message: g.message,
    deliver_on: null,
    sizing_token: sizingToken,
    total_price: input.value,
    currency: order.currency,
    // Never "pending_recipient_email": that status is the legacy reveal
    // queue (scheduled-send). Season gifts have no reveal.
    status: "sizing_collected" as const,
    sizing: { ...g.sizing },
    sizing_collected_at: sizingComplete ? now : null,
    ship_mode: g.shipMode,
    // Ship to them: the checkout address is the recipient's, reuse it for
    // seasons 2..N. Ship to me: collected later on /gift-address.
    next_shipping_address: shipToRecipient ? parentAddress : null,
    address_source: shipToRecipient && parentAddress ? ("parent_order" as const) : null,
    address_collected_at: shipToRecipient && parentAddress ? now : null,
    gift_kind: "season" as const,
    gift_tier: g.tier,
    seasons_total: input.seasons,
    box_orders: [
      {
        box_number: 1,
        shopify_order_id: id,
        shopify_order_name: order.name ?? null,
        created_at: now,
        due_on: null,
        shipped_at: null,
        fulfillment_id: null,
      },
    ],
    box_order_ids: [id],
    boxes_shipped: 0,
    boxes_remaining: input.seasons,
    next_box_due_on: null,
    // Opt-in gift note; the hourly scheduled-send cron emails it on this
    // New York date (7am or later) and stamps recipient_notice_sent_at.
    recipient_notice_on: g.recipientNoticeOn,
    recipient_notice_ordered_on: g.recipientNoticeOrderedOn,
    recipient_notice_sent_at: null,
    sizes_incomplete: sizesIncomplete,
    // Gift date for the E1 welcome / E2 fit check ("Send now" when null).
    gift_deliver_on: g.giftDeliverOn,
  };
  await createGiftOrderDoc(doc);
  if (sizesIncomplete) {
    // gift-sizes-incomplete on the paid order. Needs write_orders, so it is
    // gated (see syncSizesIncompleteTag); the doc flag above always lands.
    const tagError = await syncSizesIncompleteTag([id], true);
    if (tagError) await patchGiftOrder(id, { sizes_incomplete_tag_error: tagError }).catch(() => {});
  }
  if (!sizingComplete) {
    await patchGiftOrder(id, { last_error: "gift season order is missing sizes (check line item properties)" });
  }
  console.log(
    `[orders-paid] gift season (${g.tier}, ${input.seasons}, ${g.shipMode}) created for order ${order.id}`
  );

  const created = await getGiftOrderById(id);
  const props = {
    ...giftEventProps(id, doc),
    has_message: !!doc.gift_message,
    has_recipient_email: !!g.recipientEmail,
    recipient_notice: !!g.recipientNoticeOn,
    recipient_notice_on: g.recipientNoticeOn,
    ship_mode: g.shipMode,
    sizing_complete: sizingComplete,
    lp_source: readGiftAttribute(order.note_attributes, "lp_source"),
    utm_source: readGiftAttribute(order.note_attributes, "utm_source"),
    utm_campaign: readGiftAttribute(order.note_attributes, "utm_campaign"),
    [GIFT_SEASON_ATTR.seasons]: input.seasons,
    // Purchase event contract: seasons + value (order total) always present.
    seasons: input.seasons,
    value: input.value,
    currency: order.currency ?? "USD",
  };
  await Promise.allSettled([
    created ? mirrorGiftSeasonToSupabase(id, created) : Promise.resolve(),
    captureGiftSeasonEvent("gift_season_purchased", input.purchaserEmail || `shopify-${order.id}`, props),
    doc.next_shipping_address
      ? captureGiftSeasonEvent("gift_season_address_copied", input.purchaserEmail || `shopify-${order.id}`, {
          ...giftEventProps(id, doc),
          ship_mode: g.shipMode,
        })
      : Promise.resolve(),
    sendGifterConfirmation(id, order, doc, parentAddress),
  ]);
}

/**
 * "Your gift is on its way" to the purchaser, from our app. Gated behind
 * GIFT_SEASON_GIFTER_EMAIL_ENABLED (default off). Idempotent per order.
 */
async function sendGifterConfirmation(
  id: string,
  order: ShopifyOrder,
  doc: {
    purchaser_email: string;
    purchaser_first_name: string | null;
    recipient_first_name: string | null;
    recipient_email: string;
    seasons_total: number;
    ship_mode: "to_recipient" | "to_purchaser";
    sizing_token: string;
    sizing?: Record<string, string> | null;
  },
  shipAddress: ReturnType<typeof addressFromShopify>
): Promise<void> {
  if (process.env.GIFT_SEASON_GIFTER_EMAIL_ENABLED !== "true") return;
  if (!doc.purchaser_email) return;
  try {
    const origin = siteOrigin();
    const updateUrl = `${origin}/gift-address/${doc.sizing_token}`;
    await sendPlainText({
      to: doc.purchaser_email,
      subject: buildGifterConfirmationSubject(),
      text: buildGifterConfirmationText({
        purchaserFirstName: doc.purchaser_first_name,
        recipientFirstName: doc.recipient_first_name,
        seasonsTotal: doc.seasons_total,
        shipMode: doc.ship_mode,
        shipToLine: formatGiftAddress(shipAddress),
        hasRecipientEmail: !!doc.recipient_email,
        purchasedAt: Date.parse(order.created_at) || Date.now(),
        updateUrl,
        giftCardUrl: doc.ship_mode === "to_purchaser" ? `${origin}/gift-card/${doc.sizing_token}` : null,
        missingSizes: missingOptionalSizing(sanitizeSizing(doc.sizing ?? {})),
      }),
      // Replies (blank sizes, questions) land in Intercom.
      replyTo: REPLY_TO,
      idempotencyKey: `gift-season-gifter:${id}`,
      sendClass: "transactional",
      category: "gift_season_gifter_confirmation",
      tags: [
        { name: "category", value: "gift_season_gifter_confirmation" },
        { name: "gift_order_id", value: id },
      ],
    });
    await patchGiftOrder(id, { gifter_confirmation_sent_at: Date.now() });
    await captureGiftSeasonEvent("gift_season_gifter_confirmation_sent", doc.purchaser_email, {
      gift_order_id: id,
      ship_mode: doc.ship_mode,
      seasons_total: doc.seasons_total,
    });
  } catch (err) {
    console.error("[orders-paid] gift season gifter confirmation failed:", err);
  }
}

/**
 * When a paid Reserve membership order comes in from someone who received a
 * season gift, stamp converted_at once and fire gift_season_converted.
 */
async function markGiftSeasonConversion(
  order: ShopifyOrder,
  email: string | undefined
): Promise<void> {
  try {
    if (!email) return;
    const hasMembership = order.line_items.some(
      (li) => resolveMemberTierFromVariantId(li.variant_id) !== null
    );
    if (!hasMembership) return;
    const gifts = await getSeasonGiftsByRecipientEmail(email);
    for (const { id, data } of gifts) {
      if (data.converted_at) continue;
      const converted_at = Date.now();
      await patchGiftOrder(id, { converted_at, converted_order_id: String(order.id) });
      await mirrorGiftSeasonToSupabase(id, { ...data, converted_at });
      await captureGiftSeasonEvent("gift_season_converted", email, {
        ...giftEventProps(id, data),
        converted_order_id: String(order.id),
        offer_sent: !!data.continue_offer_sent_at,
      });
    }
  } catch (err) {
    console.error("[orders-paid] gift season conversion check failed:", err);
  }
}

// ─── Handler ──────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  // Read raw body first (needed for HMAC before JSON.parse)
  const rawBody = await request.text();

  // ── Verify webhook signature ──────────────────────────────────────────────
  const isValid = verifyShopifyHmac(request.headers, rawBody);
  if (!isValid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Auxiliary prospective lineage, before the business duplicate short-circuit.
  // A failure is not a retained receipt and must not interrupt paid-order work.
  if (await recordSourceSessionPaid(request.headers, rawBody) === "unconfirmed") {
    console.warn("[lean-source-session] paid_receipt_unconfirmed");
  }

  await mirrorLegacyShopifyDelivery(request.headers, rawBody, "orders/paid");

  const isDuplicate = await isDuplicateWebhook(request);
  if (isDuplicate) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  // ── Parse order ───────────────────────────────────────────────────────────
  let order: ShopifyOrder;
  try {
    order = JSON.parse(rawBody) as ShopifyOrder;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // ── Gift a Season box orders ─────────────────────────────────────────────
  // $0 box orders created by /api/gifts/season-dispatch for boxes 2..N of a
  // prepaid gift. They are not purchases: no analytics/ad conversions, no
  // member provisioning, no email flows. Persist to Supabase and stop.
  if (isGiftSeasonChildOrder(order.note_attributes, order.tags)) {
    await persistOrderToSupabase(order);
    return NextResponse.json({ ok: true, gift_season_box: true });
  }

  const email = order.email ?? order.customer?.email ?? undefined;
  // Account matching/creation uses the lowercased email. `email` itself is
  // left as Shopify sent it for analytics, gifts and other downstream uses.
  const accountEmail = normalizeAccountEmail(email) ?? undefined;
  const shopifyCustomerId = order.customer?.id?.toString();
  const value = parseFloat(order.total_price);
  let purchaseUserDoc: UserDocSnapshot | null = null;
  try {
    purchaseUserDoc = await resolvePurchaseUserDoc(shopifyCustomerId, email, signedUidFromOrder(order));
  } catch (err) {
    console.error("[orders-paid] user lookup failed:", err);
  }
  const firebaseUid = purchaseUserDoc?.id;
  // Tier before this order, read before tierUpdate overwrites it.
  const priorTier = (purchaseUserDoc?.data()?.tier as string | undefined) ?? null;
  const purchaseDistinctId =
    firebaseUid ??
    email ??
    (shopifyCustomerId ? `shopify-${shopifyCustomerId}` : `shopify-${order.id}`);

  // Pull the ad-click attribution so the purchase conversion can be tied
  // back to its original Google Ads / Meta click. Fallback chain:
  //   1. order.note_attributes  (set on LP via attribution.ts → cart attrs)
  //   2. purchaseUserDoc.signup_utm  (legacy: captured at user signup)
  const signupUtm = (purchaseUserDoc?.data()?.signup_utm ?? null) as
    | Record<string, unknown>
    | null;
  const orderAttr = (key: string): string | undefined => {
    const found = order.note_attributes?.find((a) => a.name === key);
    const v = found?.value;
    return typeof v === "string" && v.length > 0 ? v : undefined;
  };
  const utmString = (key: string): string | undefined => {
    const fromOrder = orderAttr(key);
    if (fromOrder) return fromOrder;
    const v = signupUtm?.[key];
    return typeof v === "string" && v.length > 0 ? v : undefined;
  };
  const shopperIp =
    getClientIp(new Headers({ "x-forwarded-for": order.browser_ip ?? "" })) ??
    getClientIp(
      new Headers({
        "x-forwarded-for": order.client_details?.browser_ip ?? "",
      })
    );

  const gaClientId = orderAttr("ga_client_id");
  // mully_anon_id is the PostHog anon distinct_id. Preferred over ga_client_id
  // because it's the same id the client-side SDK uses — so PostHog's alias
  // machinery merges the pre-signup anonymous person into the identified
  // purchase person. Fallback to gaClientId preserves the legacy behavior
  // for any orders still in flight from before this deploy.
  const mullyAnonId = orderAttr("mully_anon_id");
  const anonDistinctId = mullyAnonId ?? gaClientId;

  // ── Purchase enrichment (added 2026-07-18) ──────────────────────────────
  // 1) is_first_purchase: true iff this is the user's FIRST paid order.
  //    Derived from the Firestore user doc: absence of tier_paid_at means
  //    the tierUpdate below will be the one that stamps it. We check BEFORE
  //    the tierUpdate mutation runs so we're not racing our own write.
  // 2) purchase_type: "subscription" | "proshop" | "mixed" | "gift". Lets
  //    downstream insights partition new-sub events from renewals and
  //    pro-shop-only purchases without HogQL heuristics.
  // 3) sponsorship_ref: the raw mully_sponsor cart attribute, present iff
  //    the purchase used a sponsorship code. Attributing this here rather
  //    than in a downstream event means every purchase is queryable for
  //    referral share in a single-tile insight.
  const purchaseUserData = purchaseUserDoc?.data() as
    | { tier_paid_at?: number | null }
    | undefined;
  // Prefer Shopify's own customer.orders_count when present — it is
  // authoritative and immune to our own tier_paid_at getting reset on
  // churn. Fall back to the Firestore tier_paid_at signal for orders
  // that arrive without an attached customer (rare).
  const shopifyOrdersCount = order.customer?.orders_count;
  const isFirstPurchase =
    typeof shopifyOrdersCount === "number"
      ? shopifyOrdersCount === 1
      : !purchaseUserData?.tier_paid_at;
  // Shopify source_name identifies which sales channel the order came
  // from. Verified against production data (queried 2026-07-21):
  //   - "channel:7831744"                  = newreserve Storefront API
  //                                          (the mymully.com landing-page
  //                                          checkout — what we mean by
  //                                          "headless"). Confirmed by
  //                                          publication.name = "Mullybox
  //                                          Headless" on the same orders.
  //   - "subscription_contract_checkout_one" = Loop renewal (Subscription
  //                                          Recurring Order tag).
  //   - "shopify_draft_order"               = admin-created draft order.
  //   - "web"                               = main storefront checkout.
  //
  // We normalize the source_name into a stable `source_channel` string so
  // downstream insights can filter without knowing raw Shopify channel
  // IDs. `is_headless` becomes the boolean flag most tiles care about.
  const rawSourceName = order.source_name ?? null;
  const tagList = (order.tags ?? "")
    .split(",")
    .map((t) => t.trim().toLowerCase());
  const isSubscriptionFirst = tagList.includes("subscription first order");
  const isSubscriptionRecurring = tagList.includes(
    "subscription recurring order",
  );

  let sourceChannel: string;
  if (rawSourceName === "channel:7831744") sourceChannel = "headless";
  else if (rawSourceName === "subscription_contract_checkout_one")
    sourceChannel = "loop_renewal";
  else if (rawSourceName === "web") sourceChannel = "web";
  else if (rawSourceName === "shopify_draft_order")
    sourceChannel = "draft_order";
  else if (rawSourceName) sourceChannel = rawSourceName;
  else sourceChannel = "unknown";

  // Kept for backward compatibility with existing tiles that still filter
  // by `properties.channel`. New tiles should filter on `source_channel`
  // or `is_headless`.
  const channel = sourceChannel;
  const isHeadless = sourceChannel === "headless";

  const giftSeasons = seasonCountFromLineItems(order.line_items);
  const orderIsGift = isGiftOrder(order.note_attributes) || giftSeasons !== null;
  const purchaseType: "subscription" | "proshop" | "mixed" | "gift" = (() => {
    if (orderIsGift) return "gift";
    let hasSub = false;
    let hasProshop = false;
    for (const item of order.line_items) {
      const tier = resolveMemberTierFromVariantId(item.variant_id);
      // resolveMemberTierFromVariantId returns "access" | "member" | null.
      // Null means the variant isn't a subscription tier → pro-shop item.
      if (tier) hasSub = true;
      else hasProshop = true;
    }
    if (hasSub && hasProshop) return "mixed";
    if (hasSub) return "subscription";
    return "proshop";
  })();

  const sponsorshipRef = orderAttr("mully_sponsor") ?? null;

  const event = {
    event_name: "purchase" as const,
    user_id: purchaseDistinctId,
    anonymous_id: anonDistinctId,
    email,
    ip: shopperIp,
    user_agent: order.client_details?.user_agent ?? undefined,
    properties: {
      order_id: String(order.order_number),
      shopify_order_id: String(order.id),
      transaction_id: orderAttr("mully_txn_id") ?? String(order.order_number),
      shopify_customer_id: shopifyCustomerId,
      reserve_user_id: firebaseUid,
      value,
      currency: order.currency,
      items: order.line_items.map((item) => ({
        id: item.sku ?? String(item.id),
        name: item.title,
        quantity: item.quantity,
        price: parseFloat(item.price),
        variant_id: item.variant_id,
      })),
      gclid: utmString("gclid"),
      gbraid: utmString("gbraid"),
      wbraid: utmString("wbraid"),
      fbp: utmString("fbp"),
      fbc: utmString("fbc"),
      fbclid: utmString("fbclid"),
      utm_source: utmString("utm_source"),
      utm_medium: utmString("utm_medium"),
      utm_campaign: utmString("utm_campaign"),
      utm_content: utmString("utm_content"),
      utm_term: utmString("utm_term"),
      ga_client_id: gaClientId,
      mully_anon_id: mullyAnonId,
      is_first_purchase: isFirstPurchase,
      purchase_type: purchaseType,
      // Gift a Season: seasons + kind on the main purchase event so the
      // funnel closes in PostHog / GA without a join. Null on other orders.
      gift_kind: giftSeasons !== null ? "season" : orderIsGift ? "subscription" : null,
      seasons: giftSeasons,
      gift_ship_mode: giftSeasons !== null ? parseShipMode(orderAttr(GIFT_SEASON_ATTR.shipMode)) : null,
      // Take a Shot redemption: SHOT code (if any), and whether the order is Reserve, retail or both.
      ...takeAShotRedemption(order),
      sponsorship_ref: sponsorshipRef,
      channel,
      source_channel: sourceChannel,
      source_name_raw: rawSourceName,
      is_headless: isHeadless,
      is_subscription_first_order: isSubscriptionFirst,
      is_subscription_recurring_order: isSubscriptionRecurring,
      shopify_orders_count: shopifyOrdersCount ?? null,
      // /lp/consult A/B stamps: passed through from Shopify cart
      // attributes (set by ReserveCheckoutCTA) so purchase events can be
      // split by modal_quiz vs inline_quiz downstream in PostHog. Only
      // present on orders whose visitor originated on /lp/consult; other
      // channels (subscription LP, org, direct) will report null.
      ab_variant: orderAttr("ab_variant") ?? null,
      // home_hero_dual arm (control|dual), stamped by attributionToCartAttributes.
      ab_home_hero: orderAttr("ab_home_hero") ?? null,
      mr_ab_bucket: (() => {
        const raw = orderAttr("mr_ab_bucket");
        if (!raw) return null;
        const n = Number(raw);
        return Number.isFinite(n) ? n : null;
      })(),
      quiz_profile_id: orderAttr("quiz_profile_id") ?? null,
      // pdp_complete_look arm (vest PDP + cart test), stamped on the shop
      // cart by getProjectCartAttributes(). Same key the client registers,
      // so the PostHog experiment can read purchases directly.
      ...(() => {
        const arm = orderAttr("pdp_complete_look");
        return arm === "control" || arm === "test" ? { "$feature/pdp_complete_look": arm } : {};
      })(),
      // Deterministic Meta CAPI dedup id. Format: purchase_<shopify_order_id>.
      // The client-side confirmation page at /auth/callback fires a matching
      // fbq('track','Purchase',{},{eventID: event_id}) using the same value,
      // and Meta then dedupes the server + browser Purchase into a single
      // conversion. Without this, Meta double-counts every ad-driven order.
      event_id: `purchase_${order.id}`,
    },
    timestamp: Math.floor(Date.now() / 1000),
  };

  const eventId = randomUUID();

  // ── Update Firestore user tier + trigger email flow ──────────────────────
  // Two paths:
  //   1. Line items resolve to a known membership variant → use the existing
  //      inline provisioning below. This is the fast path for new-flow
  //      Shopify checkouts and matches behavior that's already in production.
  //   2. Line items don't resolve but the customer has an ACTIVE Loop
  //      subscription (typical for legacy Back 9 subscribers renewing via
  //      Loop, or any SKU not in NEXT_PUBLIC_SHOPIFY_*_VARIANT_IDS) → fall
  //      back to provisionPaidMemberFromLoop so we still create the Firebase
  //      user + magic link email instead of silently doing nothing.
  const tierUpdate = email && !orderIsGift
    ? (async () => {
        const tier = resolveTierFromLineItems(order.line_items);
        const outfitMembership = outfitMembershipFromPaidOrder(order);
        // Never downgrade a Reserve member who also buys Mully Access.
        if (tier === "access" && (priorTier === "member" || priorTier === "black")) return;
        // Upgrading to Reserve: drop the Access tag so the 15% segment applies.
        if ((tier === "member" || tier === "black") && order.customer?.id) {
          removeMullyAccessTag(order.customer.id).catch(err =>
            console.error("[orders-paid] mully-access untag failed:", err));
        }
        if (!tier || tier === "free") {
          // Fallback: even without a matching line item, Loop may already
          // consider this customer active. Provision only if so.
          try {
            const result = await provisionPaidMemberFromLoop(email, {
              source: "orders_paid_webhook",
              firstName: order.customer?.first_name ?? null,
            });
            if (result.status === "provisioned") {
              console.log(
                `[orders-paid] Loop fallback provisioned uid=${result.uid} tier=${result.tier}`
              );
            }
          } catch (err) {
            console.error("[orders-paid] Loop fallback failed:", err);
          }
          return;
        }
        try {
          const emailFlow = tier === "member" || tier === "black" ? "member" : "access";

          const latestPurchase = () => ({
            shopify_order_id: String(order.id),
            order_number: String(order.order_number),
            value: Number(value),
            currency: order.currency,
            event_id: `purchase_${order.id}`,
            paid_at: Date.now(),
            event_id_captured: false,
          });

          // Existing account: only touch purchase fields. Never resets
          // onboarding, profile, fit profile, password_set etc., and never
          // sends a second "Unlock your Mully account" email.
          const applyToExistingUser = async (userDoc: UserDocSnapshot) => {
            const uid = userDoc.id;
            const userData = (userDoc.data() ?? {}) as Record<string, unknown>;
            const existingTier = userData.tier as string | undefined;
            // Same never-downgrade rule as above, for docs found by fallback.
            if (tier === "access" && (existingTier === "member" || existingTier === "black")) return;
            const updates: Record<string, unknown> = {
              tier,
              updated_at: Date.now(),
              tier_paid_at: Date.now(),
              ...(outfitMembership ? { shopify_outfit_membership: outfitMembership } : {}),
              // Refresh the latest_purchase snapshot so /auth/callback can
              // dedup the CAPI Purchase for this order too, not just the
              // very first one. See the parallel comment below.
              latest_purchase: latestPurchase(),
            };
            if (shopifyCustomerId && !userData.shopify_customer_id) {
              updates.shopify_customer_id = shopifyCustomerId;
            }
            await userDoc.ref.update(updates);

            const firstName = (userData.username as string | undefined) ?? null;
            await triggerEmailFlow(uid, email, firstName, emailFlow);
          };

          if (!purchaseUserDoc) {
            const newAccountEmail = accountEmail ?? email;
            let uid: string;
            let authUserAlreadyExisted = false;
            try {
              const newUser = await adminAuth.createUser({ email: newAccountEmail });
              uid = newUser.uid;
            } catch {
              try {
                const existing = await adminAuth.getUserByEmail(newAccountEmail);
                uid = existing.uid;
                authUserAlreadyExisted = true;
              } catch (err) {
                console.error("[orders-paid] could not create or find Firebase user for", email, err);
                return;
              }
            }

            const userRef = adminDb.collection("users").doc(uid);
            if (authUserAlreadyExisted) {
              // The account exists but the lookups above missed its doc
              // (e.g. email stored with different casing). Treat it as the
              // existing user it is instead of overwriting their profile.
              const existingSnap = await userRef.get();
              if (existingSnap.exists) {
                console.log(`[orders-paid] matched existing account uid=${uid} via Firebase Auth email lookup`);
                await applyToExistingUser(existingSnap as unknown as UserDocSnapshot);
                return;
              }
            }

            // create(), not set(): if a doc appeared concurrently (e.g. the
            // user's first sign-in via syncUserProfile) it is never
            // overwritten; we fall back to the existing-user update instead.
            const newDoc = {
              email: newAccountEmail,
              tier,
              shopify_customer_id: shopifyCustomerId ?? null,
              onboarding_completed: false,
              created_at: Date.now(),
              updated_at: Date.now(),
              tier_paid_at: Date.now(),
              ...(outfitMembership ? { shopify_outfit_membership: outfitMembership } : {}),
              // Snapshot the just-paid order so the /auth/callback client
              // can fetch its value + Meta CAPI event_id for browser-side
              // dedup without re-hitting Shopify. `event_id_captured` is
              // set to false until the browser fires its Purchase pixel
              // and pings /api/purchase-context, then flipped to true so
              // refreshes don't re-fire.
              latest_purchase: latestPurchase(),
            };
            try {
              await userRef.create(newDoc);
            } catch (err) {
              const code = (err as { code?: unknown })?.code;
              const alreadyExists = code === 6 || code === "already-exists" || code === "ALREADY_EXISTS";
              if (!alreadyExists) throw err;
              const raced = await userRef.get();
              if (!raced.exists) throw err;
              await applyToExistingUser(raced as unknown as UserDocSnapshot);
              return;
            }

            const magicLink = await adminAuth.generateSignInWithEmailLink(newAccountEmail, {
              url: "https://mymully.com/login?paid=1",
              handleCodeInApp: true,
            });

            const firstName = order.customer?.first_name ?? null;
            await sendPlainText({
              to: email,
              subject: "Unlock your Mully account",
              text: `Hey${firstName ? ` ${firstName}` : ""},\n\nYour membership is confirmed. Click the link below to unlock your dashboard:\n\n${magicLink}\n\nSee you inside,\nDrew`,
              disableTracking: true,
              sendClass: "transactional",
              category: "magic_link_unlock",
            });

            await triggerEmailFlow(uid, email, firstName, emailFlow);
          } else {
            await applyToExistingUser(purchaseUserDoc);
          }
        } catch (err) {
          console.error("[orders-paid] tier update failed:", err);
        }
      })()
    : Promise.resolve();

  const foundingClaim = (async () => {
    try {
      const tagged = orderAttr(FOUNDING_100_CART_ATTR_KEY) === "true";
      if (!tagged) return;
      const giftVariantId = getFoundingHundredVariantNumericId();
      if (!giftVariantId) {
        console.warn(
          "[orders-paid] founding_100: gift variant id not configured, skipping claim"
        );
        return;
      }
      const giftLine = order.line_items.find(
        (item) => item.variant_id === giftVariantId
      );
      if (!giftLine) {
        console.log(
          `[orders-paid] founding_100: cart was tagged but gift line not in paid order ${order.id} — not claiming slot (likely removed in checkout)`
        );
        return;
      }
      const newCount = await claimFoundingHundred(String(order.id));
      if (newCount !== null) {
        console.log(
          `[orders-paid] founding_100 claim recorded for order ${order.id} → ${newCount}/100`
        );
      }
    } catch (err) {
      console.error("[orders-paid] founding_100 claim failed:", err);
    }
  })();

  const sponsorshipAttribution = (async () => {
    try {
      const result = await processSponsorship(order);
      if (result.status === "attributed") {
        console.log(
          `[orders-paid] sponsorship attributed order=${order.id} id=${result.sponsorshipId} badges=${(result.newBadges ?? []).join(",") || "none"}`,
        );
      } else if (result.status === "skipped") {
        console.log(
          `[orders-paid] sponsorship skipped order=${order.id} reason=${result.reason}`,
        );
      }
    } catch (err) {
      console.error("[orders-paid] sponsorship processing failed:", err);
    }
  })();

  const reserveConversion = (async () => {
    if (!email) return;
    try {
      const convertedIds = await markProfilesConvertedByEmail({
        email,
        shopifyOrderId: String(order.id),
      });
      if (convertedIds.length === 0) return;
      await Promise.allSettled(
        convertedIds.map((profileId) => completeSequence(profileId))
      );
      console.log(
        `[orders-paid] reserve: converted=${convertedIds.length} profiles for email=${email} order=${order.id}`
      );
    } catch (err) {
      console.error("[orders-paid] reserve conversion halt failed:", err);
    }
  })();

  /**
   * Discover-tier tagging (added 2026-08-11).
   *
   * When a visitor from /lp/discover checks out, DiscoverLPClient writes
   * a `discover_tier` cart attribute with value "discovery" | "signature"
   * | "reserve". Shopify persists cart attributes as order note_attributes
   * on the FIRST order only — Loop renewals do not inherit them because
   * renewals are created from the subscription contract, not from a cart.
   *
   * We add a safety guard: skip if the order is tagged
   * `subscription recurring order` (Loop’s auto-tag for renewal orders).
   * If both checks pass, append `discover-tier-<tier>` to the order tags
   * via the Admin API. Failures are logged and non-fatal.
   */
  const discoverTierTag = (async () => {
    try {
      const tier = orderAttr("discover_tier");
      const meta = tier ? DISCOVER_TIERS[tier] : null;
      if (!tier || !meta) return;
      if (isSubscriptionRecurring) {
        console.log(
          `[orders-paid] discover_tier: skipping recurring order ${order.id}`
        );
        return;
      }
      const tagToAdd = `discover-tier-${tier}`;
      const alreadyTagged = tagList.includes(tagToAdd.toLowerCase());
      // Warehouse note flag — what a picker sees at the top of the order in
      // Shopify admin and (via ShipHero passthrough) at the top of the pick
      // ticket. Explicit "pack shortened edit" copy for lower tiers so a
      // Discovery order doesn't get packed as the full Reserve Collection.
      const noteFlagLine = `⛑ FIRST BOX: ${meta.label.toUpperCase()}. Pack the ${meta.label} edit, not the full Reserve Collection.`;
      const currentNote = order.note ?? "";
      const noteAlreadyStamped = currentNote.includes("⛑ FIRST BOX:");
      const nextNote = noteAlreadyStamped
        ? currentNote
        : currentNote
          ? `${noteFlagLine}\n\n${currentNote}`
          : noteFlagLine;

      if (alreadyTagged && noteAlreadyStamped) return;

      const orderGid = `gid://shopify/Order/${order.id}`;

      if (!alreadyTagged) {
        const tagResult = await shopifyGraphQL<{
          tagsAdd: {
            node: { id: string } | null;
            userErrors: Array<{ field: string[]; message: string }>;
          };
        }>(
          `mutation AddDiscoverTag($id: ID!, $tags: [String!]!) {
            tagsAdd(id: $id, tags: $tags) {
              node { id }
              userErrors { field message }
            }
          }`,
          { id: orderGid, tags: [tagToAdd] }
        );
        if (tagResult.tagsAdd.userErrors.length > 0) {
          console.error(
            `[orders-paid] discover_tier tagsAdd userErrors for order ${order.id}:`,
            tagResult.tagsAdd.userErrors
          );
        } else {
          console.log(
            `[orders-paid] discover_tier: tagged order ${order.id} with ${tagToAdd}`
          );
        }
      }

      if (!noteAlreadyStamped) {
        const noteResult = await shopifyGraphQL<{
          orderUpdate: {
            order: { id: string } | null;
            userErrors: Array<{ field: string[]; message: string }>;
          };
        }>(
          `mutation PrependDiscoverNote($input: OrderInput!) {
            orderUpdate(input: $input) {
              order { id }
              userErrors { field message }
            }
          }`,
          { input: { id: orderGid, note: nextNote } }
        );
        if (noteResult.orderUpdate.userErrors.length > 0) {
          console.error(
            `[orders-paid] discover_tier orderUpdate userErrors for order ${order.id}:`,
            noteResult.orderUpdate.userErrors
          );
        } else {
          console.log(
            `[orders-paid] discover_tier: prepended pick note on order ${order.id}`
          );
        }
      }
    } catch (err) {
      console.error("[orders-paid] discover_tier tagging failed:", err);
    }
  })();

  const giftPersist = (async () => {
    try {
      if (!orderIsGift) return;

      const recipientEmail = readGiftAttribute(
        order.note_attributes,
        "gift_recipient_email"
      );
      if (giftSeasons !== null) {
        await persistGiftSeasonOrder(order, {
          seasons: giftSeasons,
          purchaserEmail: email ?? "",
          shopifyCustomerId: shopifyCustomerId ?? null,
          value,
        });
        return;
      }
      if (!recipientEmail) {
        console.warn(
          "[orders-paid] gift order missing recipient email — skipping gift_orders create",
          { order: order.id }
        );
        return;
      }

      const giftDocId = String(order.id);
      await createGiftOrderDoc({
        shopify_order_id: giftDocId,
        shopify_order_number: String(order.order_number),
        shopify_customer_id: shopifyCustomerId ?? null,
        purchaser_email: email ?? "",
        purchaser_first_name: order.customer?.first_name ?? null,
        recipient_email: recipientEmail,
        recipient_first_name: readGiftAttribute(
          order.note_attributes,
          "gift_recipient_name"
        ),
        gift_message: readGiftAttribute(order.note_attributes, "gift_message"),
        deliver_on: readGiftAttribute(order.note_attributes, "gift_deliver_on"),
        sizing_token: createSizingToken(),
        total_price: value,
        currency: order.currency,
        status: "pending_recipient_email",
      });
      console.log(
        `[orders-paid] gift_orders created for shopify order ${order.id} (recipient ${recipientEmail})`
      );
    } catch (err) {
      console.error("[orders-paid] gift_orders create failed:", err);
    }
  })();

  await Promise.allSettled([
    dispatchAnalyticsEvent(event),
    persistAnalyticsEvent(eventId, event),
    aggregateKpiDaily(event),
    tierUpdate,
    // Mully Access: tag the member and refund the join-order difference.
    handleMullyAccessPaidOrder(order, { priorTier }).catch(err =>
      console.error("[orders-paid] mully-access handling failed:", err)),
    giftPersist,
    // Gift a Season: did a past season-gift recipient just join Reserve?
    orderIsGift ? Promise.resolve() : markGiftSeasonConversion(order, email),
    foundingClaim,
    sponsorshipAttribution,
    reserveConversion,
    discoverTierTag,
    // ── NEW: persist order + line items to Supabase ────────────────────────
    // Runs in parallel with analytics so it never delays the 200 response.
    // Non-fatal: all errors are caught inside persistOrderToSupabase.
    persistOrderToSupabase(order),
    // ── Style Game funnel: link paid order to stylegame_lead + pause cycle 2
    // Non-fatal: every branch logs and swallows so the webhook still 200s.
    stylegamePersist(order),
  ]);

  // Shopify expects a 200 response quickly or it will retry
  return NextResponse.json({ ok: true });
}

/**
 * Style Game funnel post-purchase handler.
 *
 * 1. Detects `funnel=stylegame` (cart attribute) OR a line item on the
 *    Style Game selling plan.
 * 2. Upserts the matching `stylegame_lead` row → status `paid`.
 * 3. Pushes the Loop subscription's next_billing_date out `STYLEGAME_PAUSE_DAYS`
 *    days so cycle 2 does not auto-bill before the stylist approves picks.
 *
 * Failures at every step are logged and swallowed. This block never
 * throws — the webhook still 200s.
 */
async function stylegamePersist(order: {
  id: number;
  name?: string | null;
  email?: string | null;
  customer?: { id?: number | null; email?: string | null } | null;
  note_attributes?: Array<{ name: string; value: string }> | null;
  line_items?: Array<{
    properties?: Array<{ name: string; value: string }> | null;
    selling_plan_allocation?: {
      selling_plan?: { id?: number | null } | null;
    } | null;
  }> | null;
}): Promise<void> {
  try {
    if (!isStylegameOrder(order)) return;

    // 1. Link the order to a stylegame_lead row.
    const linked = await linkOrderToLead(order);
    console.log(
      `[orders-paid] stylegame: order ${order.id} linked to lead ${linked.id} (matched=${linked.matched})`
    );

    if (linked.matched === "already") {
      // Idempotency — the pause has already been applied.
      return;
    }

    // Fire PostHog server-side sg_paid event. Distinct id: shopify_customer_id
    // if present (aligns with post-purchase identify), else fall back to the
    // mully_anon_id captured on the order (same id used by client-side
    // PostHog SDK on /lp/stylegame).
    const sgAttrs = order.note_attributes ?? [];
    const sgReadAttr = (key: string) =>
      sgAttrs.find((a) => a.name === key)?.value ?? null;
    const sgMullyAnonId = sgReadAttr("mully_anon_id");
    const posthogDistinctId =
      (order.customer?.id != null
        ? String(order.customer.id)
        : sgMullyAnonId) ?? null;
    // Fire and forget — captureStylegameEvent never throws.
    await captureStylegameEvent("sg_paid", posthogDistinctId, {
      lead_id: linked.id,
      shopify_order_id: String(order.id),
      shopify_order_name: order.name ?? null,
      profile_key: sgReadAttr("stylegame_profile"),
      profile_name: sgReadAttr("stylegame_profile_name"),
      utm_source: sgReadAttr("utm_source"),
      utm_medium: sgReadAttr("utm_medium"),
      utm_campaign: sgReadAttr("utm_campaign"),
      value: 5,
      currency: "USD",
    });

    // 2. Pause cycle 2 in Loop.
    const shopifyCustomerId = order.customer?.id
      ? String(order.customer.id)
      : null;
    if (!shopifyCustomerId) {
      console.warn(
        `[orders-paid] stylegame: order ${order.id} has no customer.id — cannot pause Loop subscription. Lead row still saved.`
      );
      return;
    }

    // Retry once at 15s because Loop can lag Shopify by a few seconds
    // when the subscription is being provisioned from the checkout.
    let sub: { id?: string; status?: string } | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const rawSubs = await getLoopRawSubscriptions(shopifyCustomerId).catch(
        (err) => {
          console.warn(
            `[orders-paid] stylegame: Loop raw-subs attempt ${attempt + 1} failed for ${shopifyCustomerId}:`,
            err
          );
          return [] as Array<Record<string, unknown>>;
        }
      );
      sub =
        rawSubs.find((s) => {
          if (String((s as { status?: string }).status ?? "").toUpperCase() !== "ACTIVE") return false;
          const lines =
            ((s as { lines?: Array<{ variantShopifyId?: number | string | null }> })
              .lines ?? []);
          return lines.some(
            (l) => Number(l.variantShopifyId) === STYLEGAME_VARIANT_NUMERIC_ID
          );
        }) as { id?: string; status?: string } | null;
      if (sub) break;
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 15000));
      }
    }

    if (!sub || !sub.id) {
      console.warn(
        `[orders-paid] stylegame: no ACTIVE Loop subscription on variant ${STYLEGAME_VARIANT_NUMERIC_ID} found for customer ${shopifyCustomerId} after retry. Cycle 2 will bill on default cadence.`
      );
      return;
    }

    const nextEpochSeconds = Math.floor(
      (Date.now() + STYLEGAME_PAUSE_DAYS * 86400 * 1000) / 1000
    );
    await updateLoopSubscriptionNextBillingDate(
      String(sub.id),
      nextEpochSeconds
    );
    await recordLeadLoopPause(
      linked.id,
      String(sub.id),
      nextEpochSeconds
    );
    console.log(
      `[orders-paid] stylegame: paused Loop subscription ${sub.id} for order ${order.id} until ${new Date(nextEpochSeconds * 1000).toISOString()}`
    );
  } catch (err) {
    console.error("[orders-paid] stylegame: unexpected error (swallowed):", err);
  }
}
