import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { GiftOrderDoc } from "@/lib/gifts/giftOrder";

const shopifyGraphQLMock = vi.fn();
const getSeasonGiftsInFlightMock = vi.fn();
const getGiftOrderByIdMock = vi.fn();
const patchGiftOrderMock = vi.fn();
const updateGiftOrderStatusMock = vi.fn();
const supabaseUpsertMock = vi.fn().mockResolvedValue({ error: null });

vi.mock("@/app/api/_lib/shopifyAdmin", () => ({
  shopifyGraphQL: (...args: unknown[]) => shopifyGraphQLMock(...args),
}));

vi.mock("@/app/api/_lib/supabaseService", () => ({
  getSupabaseService: () => ({
    from: () => ({
      upsert: (...args: unknown[]) => supabaseUpsertMock(...args),
    }),
  }),
}));

vi.mock("@/lib/gifts/giftOrder", () => ({
  getSeasonGiftsInFlight: (...args: unknown[]) => getSeasonGiftsInFlightMock(...args),
  getGiftOrderById: (...args: unknown[]) => getGiftOrderByIdMock(...args),
  patchGiftOrder: (...args: unknown[]) => patchGiftOrderMock(...args),
  updateGiftOrderStatus: (...args: unknown[]) => updateGiftOrderStatusMock(...args),
}));

vi.mock("@/lib/email/resend", () => ({
  sendPlainText: vi.fn().mockResolvedValue({ id: "email-1" }),
}));

import {
  getOrderSuccessFulfillment,
  recordSeasonBoxShipped,
} from "@/lib/gifts/giftSeasonServer";
import { GET } from "@/app/api/gifts/season-dispatch/route";

function makeSeasonGift(overrides: Partial<GiftOrderDoc> = {}): GiftOrderDoc {
  return {
    shopify_order_id: "7458696200384",
    shopify_order_number: "63591",
    purchaser_email: "buyer@example.com",
    purchaser_first_name: "Alex",
    recipient_email: "recipient@example.com",
    recipient_first_name: "Sam",
    gift_kind: "season",
    gift_tier: "signature",
    seasons_total: 2,
    boxes_shipped: 0,
    boxes_remaining: 2,
    first_box_shipped_at: null,
    next_box_due_on: null,
    box_orders: [
      {
        box_number: 1,
        shopify_order_id: "7458696200384",
        shopify_order_name: "#63591",
        created_at: Date.parse("2026-12-10T12:00:00Z"),
        due_on: null,
        shipped_at: null,
        fulfillment_id: null,
      },
    ],
    box_order_ids: ["7458696200384"],
    deliver_on: "2026-12-10",
    sizing_token: "tok-1",
    sizing: { shirt: "L" },
    ship_mode: "to_recipient",
    next_shipping_address: {
      first_name: "Sam",
      last_name: "Golfer",
      address1: "123 Fairway Ln",
      city: "Detroit",
      province_code: "MI",
      country_code: "US",
      zip: "48201",
    },
    status: "sized",
    total_price: 398,
    currency: "USD",
    created_at: Date.parse("2026-12-10T12:00:00Z"),
    updated_at: Date.parse("2026-12-10T12:00:00Z"),
    status_history: [],
    ...overrides,
  } as GiftOrderDoc;
}

describe("Gift a Season fulfillment reconciliation", () => {
  const prevCronSecret = process.env.CRON_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = "test-cron-secret";
  });

  afterEach(() => {
    if (prevCronSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = prevCronSecret;
  });

  it("getOrderSuccessFulfillment picks earliest SUCCESS fulfillment and ignores non-success", async () => {
    shopifyGraphQLMock.mockResolvedValueOnce({
      order: {
        fulfillments: [
          {
            id: "gid://shopify/Fulfillment/100",
            status: "CANCELLED",
            createdAt: "2026-12-14T10:00:00Z",
            trackingInfo: [{ number: "OLD" }],
          },
          {
            id: "gid://shopify/Fulfillment/202",
            status: "SUCCESS",
            createdAt: "2026-12-16T15:00:00Z",
            trackingInfo: [{ number: "TRK2" }],
          },
          {
            id: "gid://shopify/Fulfillment/201",
            status: "SUCCESS",
            createdAt: "2026-12-15T19:49:03Z",
            trackingInfo: [{ number: "1Z2955D80332276241" }],
          },
        ],
      },
    });

    const f = await getOrderSuccessFulfillment("7458696200384");
    expect(f).toEqual({
      id: "201",
      shippedAt: Date.parse("2026-12-15T19:49:03Z"),
      trackingNumber: "1Z2955D80332276241",
    });
  });

  it("getOrderSuccessFulfillment returns null when order has no SUCCESS fulfillment", async () => {
    shopifyGraphQLMock.mockResolvedValueOnce({
      order: { fulfillments: [{ id: "gid://shopify/Fulfillment/1", status: "PENDING", createdAt: "2026-12-15T00:00:00Z", trackingInfo: [] }] },
    });
    expect(await getOrderSuccessFulfillment("7458696200384")).toBeNull();
    expect(await getOrderSuccessFulfillment("not-numeric")).toBeNull();
  });

  it("recordSeasonBoxShipped preserves historical ship date, computes +3m next_box_due_on, and is idempotent", async () => {
    const gift = makeSeasonGift({ seasons_total: 2 });
    const dec15 = Date.parse("2026-12-15T19:49:03Z");

    const res = await recordSeasonBoxShipped(
      "7458696200384",
      gift,
      "7458696200384",
      { id: "6823216939200", shippedAt: dec15, trackingNumber: "1Z2955D80332276241" },
      "reconcile"
    );

    expect(res.status).toBe("counted");
    expect(res.updated.status).toBe("season_active");
    expect(res.updated.boxes_shipped).toBe(1);
    expect(res.updated.boxes_remaining).toBe(1);
    expect(res.updated.first_box_shipped_at).toBe(dec15);
    expect(res.updated.next_box_due_on).toBe("2027-03-15");
    expect(updateGiftOrderStatusMock).toHaveBeenCalledTimes(1);
    expect(supabaseUpsertMock).toHaveBeenCalledTimes(1);

    // Calling again on the updated doc is a no-op
    const res2 = await recordSeasonBoxShipped(
      "7458696200384",
      res.updated,
      "7458696200384",
      { id: "6823216939200", shippedAt: dec15, trackingNumber: "1Z2955D80332276241" },
      "reconcile"
    );
    expect(res2.status).toBe("already_counted");
    expect(updateGiftOrderStatusMock).toHaveBeenCalledTimes(1);
  });

  it("recordSeasonBoxShipped marks a 1-season gift completed", async () => {
    const gift = makeSeasonGift({ seasons_total: 1, boxes_remaining: 1 });
    const dec15 = Date.parse("2026-12-15T19:49:03Z");

    const res = await recordSeasonBoxShipped(
      "7458696200384",
      gift,
      "7458696200384",
      { id: "6823216939200", shippedAt: dec15 },
      "reconcile"
    );
    expect(res.status).toBe("completed");
    expect(res.updated.status).toBe("completed");
    expect(res.updated.boxes_remaining).toBe(0);
    expect(res.updated.completed_at).toBe(dec15);
  });

  it("GET /api/gifts/season-dispatch reconciles missed fulfillments and skips already-shipped boxes", async () => {
    const unshippedGift = makeSeasonGift({ shopify_order_id: "111", shopify_order_number: "63865", box_orders: [{ box_number: 1, shopify_order_id: "111", shopify_order_name: "#63865", created_at: Date.parse("2026-12-14T12:00:00Z"), due_on: null, shipped_at: null, fulfillment_id: null }] });
    const shippedGift = makeSeasonGift({
      shopify_order_id: "222",
      shopify_order_number: "63866",
      status: "season_active",
      boxes_shipped: 1,
      boxes_remaining: 1,
      first_box_shipped_at: Date.parse("2026-12-15T19:00:00Z"),
      next_box_due_on: "2027-03-15",
      box_orders: [{ box_number: 1, shopify_order_id: "222", shopify_order_name: "#63866", created_at: Date.parse("2026-12-14T12:00:00Z"), due_on: null, shipped_at: Date.parse("2026-12-15T19:00:00Z"), fulfillment_id: "999" }],
    });

    getSeasonGiftsInFlightMock.mockResolvedValueOnce([
      { id: "111", data: unshippedGift },
      { id: "222", data: shippedGift },
    ]);
    shopifyGraphQLMock.mockResolvedValueOnce({
      order: {
        fulfillments: [
          {
            id: "gid://shopify/Fulfillment/5555",
            status: "SUCCESS",
            createdAt: "2026-12-15T20:00:00Z",
            trackingInfo: [{ number: "1ZTEST" }],
          },
        ],
      },
    });

    const req = new NextRequest("https://mymully.com/api/gifts/season-dispatch", {
      headers: { authorization: "Bearer test-cron-secret" },
    });
    const resp = await GET(req);
    const json = await resp.json();

    expect(resp.status).toBe(200);
    expect(shopifyGraphQLMock).toHaveBeenCalledTimes(1);
    expect(json.results).toContainEqual({
      id: "111",
      action: "shipment_synced",
      box_number: 1,
      order: "#63865",
    });
    expect(updateGiftOrderStatusMock).toHaveBeenCalledTimes(1);
  });

  it("GET /api/gifts/season-dispatch?dry=1 reports would_sync_shipment without writing", async () => {
    const unshippedGift = makeSeasonGift();
    getSeasonGiftsInFlightMock.mockResolvedValueOnce([
      { id: "7458696200384", data: unshippedGift },
    ]);
    shopifyGraphQLMock.mockResolvedValueOnce({
      order: {
        fulfillments: [
          {
            id: "gid://shopify/Fulfillment/6823216939200",
            status: "SUCCESS",
            createdAt: "2026-12-15T19:49:03Z",
            trackingInfo: [],
          },
        ],
      },
    });

    const req = new NextRequest("https://mymully.com/api/gifts/season-dispatch?dry=1", {
      headers: { authorization: "Bearer test-cron-secret" },
    });
    const resp = await GET(req);
    const json = await resp.json();

    expect(resp.status).toBe(200);
    expect(json.results).toContainEqual({
      id: "7458696200384",
      action: "would_sync_shipment",
      box_number: 1,
      order: "#63591",
    });
    expect(updateGiftOrderStatusMock).not.toHaveBeenCalled();
  });
});
