/**
 * POST /api/webhooks/shopify/fulfillments-create
 *
 * Shopify webhook: fulfillments/create. Used by the gifting Phase 2 pipeline
 * to detect that the first gift box has shipped. If the originating order is
 * a gift, we flip the gift_orders doc to "first_box_shipped" and the
 * post-first-shipment cron picks it up to cancel the Loop subscription.
 *
 * Required env vars:
 *   SHOPIFY_WEBHOOK_SECRET — secret set on the webhook in Shopify admin
 *
 * Setup in Shopify admin:
 *   Settings → Notifications → Webhooks → Create webhook
 *     Event: Fulfillment creation
 *     Format: JSON
 *     URL: https://mymully.com/api/webhooks/shopify/fulfillments-create
 *
 * Shopify retries non-2xx responses for up to 48h, so we return 200 even on
 * non-gift orders.
 */

import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import {
  getGiftOrderById,
  getSeasonGiftByBoxOrderId,
  updateGiftOrderStatus,
} from "@/lib/gifts/giftOrder";
import { recordSeasonBoxShipped } from "@/lib/gifts/giftSeasonServer";
import { verifyShopifyHmac } from "@/lib/events/verify";
import { mirrorLegacyShopifyDelivery } from "@/lib/events/ingest";

async function isDuplicateWebhook(request: NextRequest): Promise<boolean> {
  const webhookId = request.headers.get("x-shopify-webhook-id");
  if (!webhookId) return false;

  const dedupeKey = `shopify-fulfillments-create:${webhookId}`;
  const ref = adminDb.collection("webhook_receipts").doc(dedupeKey);

  try {
    const existing = await ref.get();
    if (existing.exists) return true;
    await ref.set({
      webhook_id: webhookId,
      topic: "fulfillments/create",
      provider: "shopify",
      received_at: Date.now(),
    });
  } catch (err) {
    console.error("[fulfillments-create] dedupe check failed:", err);
  }
  return false;
}

interface FulfillmentBody {
  id: number;
  order_id: number;
  status: string;
  created_at?: string | null;
  tracking_number?: string | null;
  tracking_url?: string | null;
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();

  if (!verifyShopifyHmac(request.headers, rawBody)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await mirrorLegacyShopifyDelivery(request.headers, rawBody, "fulfillments/create");

  if (await isDuplicateWebhook(request)) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  let body: FulfillmentBody;
  try {
    body = JSON.parse(rawBody) as FulfillmentBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const orderId = String(body.order_id);
  try {
    // Gift a Season: box 1 is the paid order, boxes 2..N are $0 child
    // orders. Either one shipping counts down the prepaid balance.
    const season = await getSeasonGiftByBoxOrderId(orderId);
    if (season?.data.gift_kind === "season") {
      const parsedAt = body.created_at ? Date.parse(body.created_at) : NaN;
      const result = await recordSeasonBoxShipped(
        season.id,
        season.data,
        orderId,
        {
          id: String(body.id),
          shippedAt: Number.isFinite(parsedAt) ? parsedAt : Date.now(),
          trackingNumber: body.tracking_number ?? null,
        },
        "webhook"
      );
      return NextResponse.json({ ok: true, gift_season: result.status });
    }

    const gift = await getGiftOrderById(orderId);
    if (!gift) {
      // Not a gift order — fine, just acknowledge.
      return NextResponse.json({ ok: true, gift: false });
    }

    // Only flip if we haven't already shipped this gift.
    if (
      gift.status === "first_box_shipped" ||
      gift.status === "completed"
    ) {
      return NextResponse.json({ ok: true, alreadyShipped: true });
    }

    await updateGiftOrderStatus(
      orderId,
      "first_box_shipped",
      {
        first_box_shipped_at: Date.now(),
      },
      `Shopify fulfillment ${body.id} created (${body.tracking_number ?? "no tracking"})`
    );
    console.log(
      `[fulfillments-create] gift ${orderId} → first_box_shipped (Loop cancel queued)`
    );
  } catch (err) {
    console.error("[fulfillments-create] gift update failed:", err);
  }

  return NextResponse.json({ ok: true });
}
