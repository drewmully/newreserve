import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "fs";
import path from "path";

const shopifyGraphQLMock = vi.hoisted(() => vi.fn());
vi.mock("@/app/api/_lib/shopifyAdmin", () => ({ shopifyGraphQL: shopifyGraphQLMock }));
vi.mock("@/app/api/_lib/supabaseService", () => ({ getSupabaseService: () => null }));
vi.mock("posthog-node", () => ({ PostHog: vi.fn() }));

import {
  GIFT_SIGN_OFF,
  buildGifterConfirmationText,
  buildSeasonNoticeText,
  gifterMissingSizesLine,
  type GifterConfirmationArgs,
} from "@/lib/email/templates/giftSeasonEmails";
import {
  GIFT_SIZES_INCOMPLETE_TAG,
  formatMissingSizesList,
  isGiftSizesIncomplete,
  missingOptionalSizing,
  sanitizeSizing,
} from "@/lib/gifts/giftSizing";
import { createSeasonBoxOrder, syncSizesIncompleteTag } from "@/lib/gifts/giftSeasonServer";
import type { GiftOrderDoc } from "@/lib/gifts/giftOrder";

const FULL = { shirt: "L", waist: "34", inseam: '32"', shoe: "10", glove_size: "ML", glove_hand: "Left" };
const PARTIAL = { shirt: "L", waist: "34", inseam: '32"', glove_size: "ML" }; // shoe + glove hand blank

const EXACT =
  "A few of their sizes are blank (shoe size, glove hand). Reply with any you know and we'll pass them to the stylist.";

function args(over: Partial<GifterConfirmationArgs> = {}): GifterConfirmationArgs {
  return {
    purchaserFirstName: "Pat",
    recipientFirstName: "Sam",
    seasonsTotal: 2,
    shipMode: "to_recipient",
    shipToLine: "Sam Lee, 1 Main St, Detroit, MI 48201",
    hasRecipientEmail: true,
    purchasedAt: Date.UTC(2026, 11, 14),
    updateUrl: "https://mymully.com/gift-sizing/tok",
    ...over,
  };
}

describe("gifter confirmation blank-sizes line", () => {
  const missing = missingOptionalSizing(sanitizeSizing(PARTIAL));

  it("uses the exact copy and the season-notice list format", () => {
    expect(gifterMissingSizesLine(missing)).toBe(EXACT);
    expect(formatMissingSizesList(missing)).toBe("shoe size, glove hand");
    expect(formatMissingSizesList(["Pant waist", "Pant inseam", "Shoe size (US)", "Glove size", "Glove hand"])).toBe(
      "pant waist, pant inseam, shoe size, glove size, glove hand"
    );
    expect(formatMissingSizesList(missing)).not.toMatch(/\(|\bus\b/);
    // Same list text as the season notice.
    const notice = buildSeasonNoticeText({
      recipientFirstName: "Sam",
      seasonNumber: 2,
      seasonsTotal: 2,
      dueOn: "2027-03-15",
      shipToLine: "Sam Lee, 1 Main St, Detroit, MI 48201",
      updateUrl: "https://mymully.com/gift-sizing/tok",
      missingSizes: missing,
    });
    expect(notice).toContain("(shoe size, glove hand)");
  });

  for (const shipMode of ["to_recipient", "to_purchaser"] as const) {
    for (const seasonsTotal of [1, 3]) {
      it(`renders under the summary (${shipMode}, ${seasonsTotal} season)`, () => {
        const text = buildGifterConfirmationText(
          args({ shipMode, seasonsTotal, missingSizes: missing, giftCardUrl: shipMode === "to_purchaser" ? "https://mymully.com/gift-card/tok" : null })
        );
        expect(text).toContain(EXACT);
        const at = text.indexOf(EXACT);
        expect(at).toBeGreaterThan(text.indexOf("Season 1 ships"));
        expect(at).toBeLessThan(text.indexOf("Paid once. It never renews."));
        if (seasonsTotal > 1) expect(at).toBeGreaterThan(text.indexOf("Update them any time"));
        if (shipMode === "to_purchaser") expect(at).toBeLessThan(text.indexOf("Want a card"));
        expect(text.trimEnd().endsWith(`\n${GIFT_SIGN_OFF}`)).toBe(true);
        expect(GIFT_SIGN_OFF).toBe("Drew / CEO, Mully");
        expect(text).not.toContain("Founder");
        expect(text).not.toMatch(/\bbox(es)?\b/i);
        expect(text).not.toContain("\u2014");
      });

      it(`omits the line when nothing is blank (${shipMode}, ${seasonsTotal} season)`, () => {
        for (const m of [[], undefined]) {
          const text = buildGifterConfirmationText(args({ shipMode, seasonsTotal, missingSizes: m }));
          expect(text).not.toContain("sizes are blank");
        }
        expect(gifterMissingSizesLine([])).toBeNull();
      });
    }
  }
});

describe("isGiftSizesIncomplete", () => {
  it("is true when any optional size is blank and false when all are set", () => {
    expect(isGiftSizesIncomplete(PARTIAL)).toBe(true);
    expect(isGiftSizesIncomplete({ shirt: "L" })).toBe(true);
    expect(isGiftSizesIncomplete(null)).toBe(true);
    expect(isGiftSizesIncomplete(FULL)).toBe(false);
  });
});

describe("syncSizesIncompleteTag", () => {
  beforeEach(() => {
    shopifyGraphQLMock.mockReset();
    delete process.env.GIFT_SEASON_ORDER_TAG_WRITES;
  });

  it("does not call Shopify while write_orders is not granted (flag off)", async () => {
    const r = await syncSizesIncompleteTag(["123"], true);
    expect(r).toMatch(/write_orders/);
    expect(shopifyGraphQLMock).not.toHaveBeenCalled();
  });

  it("adds and removes the tag when enabled", async () => {
    process.env.GIFT_SEASON_ORDER_TAG_WRITES = "true";
    shopifyGraphQLMock.mockImplementation(async (q: string) =>
      q.includes("tagsAdd") ? { tagsAdd: { userErrors: [] } } : { tagsRemove: { userErrors: [] } }
    );
    expect(await syncSizesIncompleteTag(["123", "123", "bad"], true)).toBeNull();
    expect(shopifyGraphQLMock).toHaveBeenCalledTimes(1);
    expect(shopifyGraphQLMock.mock.calls[0][1]).toEqual({
      id: "gid://shopify/Order/123",
      tags: [GIFT_SIZES_INCOMPLETE_TAG],
    });
    expect(await syncSizesIncompleteTag(["123", "456"], false)).toBeNull();
    expect(shopifyGraphQLMock.mock.calls[1][0]).toContain("tagsRemove");
    expect(shopifyGraphQLMock).toHaveBeenCalledTimes(3);
  });

  it("never throws and reports scope errors", async () => {
    process.env.GIFT_SEASON_ORDER_TAG_WRITES = "true";
    shopifyGraphQLMock.mockRejectedValueOnce(new Error("Access denied for tagsAdd field"));
    shopifyGraphQLMock.mockResolvedValueOnce({ tagsAdd: { userErrors: [{ field: null, message: "nope" }] } });
    const r = await syncSizesIncompleteTag(["1", "2"], true);
    expect(r).toContain("1: Access denied");
    expect(r).toContain("2: nope");
  });

  it("is a no-op for no ids", async () => {
    expect(await syncSizesIncompleteTag([], true)).toBeNull();
  });
});

describe("season $0 order tag", () => {
  const gift = (sizing: Record<string, string>): GiftOrderDoc =>
    ({
      shopify_order_id: "999",
      shopify_order_number: "1999",
      seasons_total: 2,
      gift_tier: "core",
      ship_mode: "to_recipient",
      recipient_first_name: "Sam",
      recipient_email: "sam@example.com",
      next_shipping_address: {
        first_name: "Sam",
        last_name: "Lee",
        address1: "1 Main St",
        city: "Detroit",
        province: "MI",
        zip: "48201",
        country_code: "US",
      },
      sizing,
    }) as unknown as GiftOrderDoc;

  async function draftTags(sizing: Record<string, string>): Promise<string[]> {
    shopifyGraphQLMock.mockReset();
    let tags: string[] = [];
    shopifyGraphQLMock.mockImplementation(async (q: string, vars: { input?: { tags: string[] } }) => {
      if (q.includes("GiftSeasonExisting")) return { orders: { nodes: [] } };
      if (q.includes("draftOrderCreate")) {
        tags = vars.input?.tags ?? [];
        return { draftOrderCreate: { draftOrder: { id: "gid://shopify/DraftOrder/1" }, userErrors: [] } };
      }
      if (q.includes("draftOrderComplete"))
        return {
          draftOrderComplete: { draftOrder: { order: { id: "gid://shopify/Order/5", name: "#5" } }, userErrors: [] },
        };
      return {};
    });
    await createSeasonBoxOrder("999", gift(sizing), 2).catch(() => {});
    return tags;
  }

  it("tags the child order at creation when sizes are incomplete", async () => {
    const tags = await draftTags(PARTIAL);
    expect(tags).toContain("gift-parent-999");
    expect(tags).toContain(GIFT_SIZES_INCOMPLETE_TAG);
  });

  it("leaves the tag off when sizes are complete", async () => {
    const tags = await draftTags(FULL);
    expect(tags).toContain("gift-parent-999");
    expect(tags).not.toContain(GIFT_SIZES_INCOMPLETE_TAG);
  });
});

describe("wiring", () => {
  const src = (f: string) => readFileSync(path.resolve(__dirname, "../..", f), "utf8");

  it("gifter confirmation passes blank sizes and replies go to info@mymully.com (Intercom)", () => {
    expect(src("src/lib/email/resend.ts")).toMatch(/REPLY_TO\s*=\s*"info@mymully\.com"/);
    const route = src("src/app/api/webhooks/shopify/orders-paid/route.ts");
    const send = route.slice(route.indexOf("async function sendGifterConfirmation"));
    expect(send).toContain("missingSizes: missingOptionalSizing(sanitizeSizing(doc.sizing ?? {}))");
    expect(send).toContain("replyTo: REPLY_TO");
  });

  it("paid gift orders record the doc flag and request the parent tag", () => {
    const route = src("src/app/api/webhooks/shopify/orders-paid/route.ts");
    expect(route).toContain("sizes_incomplete: sizesIncomplete");
    expect(route).toContain("syncSizesIncompleteTag([id], true)");
  });

  it("submit-address clears the flag and tags once sizes are complete", () => {
    const route = src("src/app/api/gifts/submit-address/route.ts");
    expect(route).toContain("sizes_incomplete: isGiftSizesIncomplete(sizing)");
    expect(route).toMatch(/data\.sizes_incomplete && !patch\.sizes_incomplete/);
    expect(route).toContain("syncSizesIncompleteTag(orderIds, false)");
  });
});
