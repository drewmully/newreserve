/**
 * Read Gift a Season data off a paid Shopify order (webhook payload). Line
 * item properties (from Storefront cart line attributes) are what the
 * stylist sees; cart note_attributes carry the same values for the webhook.
 * Pure, so tests cover it without Shopify.
 */

import {
  GIFT_SEASON_ATTR,
  ALL_GIFT_SEASON_OPTIONS,
  GIFT_SEASON_SKU_RE,
  giftTierFromLineItem,
  parseGiftTier,
  parseShipMode,
  readAttr,
} from "@/lib/gifts/giftSeason";
import { sizingFromAttributes } from "@/lib/gifts/giftSizing";
import { isIsoDate, newYorkToday, readGiftNoticeOn } from "@/lib/gifts/giftRecipientNotice";

type Prop = { name: string; value: string };
interface LineLike {
  sku?: string | null;
  variant_id?: number | string | null;
  properties?: Prop[] | null;
}

/** The gift season line on a paid order (matched by SKU or variant id). */
export function giftSeasonLine<T extends LineLike>(lineItems: T[] | null | undefined): T | null {
  return (
    (lineItems ?? []).find((li) => {
      const sku = (li.sku ?? "").trim().toUpperCase();
      if (GIFT_SEASON_SKU_RE.test(sku)) return true;
      return ALL_GIFT_SEASON_OPTIONS.some((o) => o.variantId === String(li.variant_id ?? ""));
    }) ?? null
  );
}

/** Gift data from cart note_attributes, falling back to line properties. */
export function readGiftSeasonOrderData(order: {
  note_attributes?: Array<{ name: string; value: string }> | null;
  line_items: LineLike[];
  created_at?: string | null;
}) {
  const line = giftSeasonLine(order.line_items);
  const props = (line?.properties ?? []).map((p) => ({ name: p.name, value: p.value }));
  const notes = order.note_attributes ?? [];
  const pick = (noteKey: string, propKey: string) =>
    readAttr(notes, noteKey) ?? readAttr(props, propKey);
  const tierAttr = readAttr(notes, GIFT_SEASON_ATTR.tier);
  const recipientEmail = (pick("gift_recipient_email", "_recipient_email") ?? "").toLowerCase();
  const orderMs = (order.created_at ? Date.parse(order.created_at) : NaN) || Date.now();
  const recipientNoticeOn = readGiftNoticeOn(notes, recipientEmail, orderMs);
  const deliverOn = readAttr(notes, "gift_deliver_on");
  return {
    /** Line SKU / variant wins (what was paid for); cart attribute next. */
    tier: (line ? giftTierFromLineItem(line) : null) ?? parseGiftTier(tierAttr),
    recipientName: pick("gift_recipient_name", "Recipient"),
    recipientEmail,
    /** Opt-in gift note date (YYYY-MM-DD, New York) or null. */
    recipientNoticeOn,
    /** New York date the order was placed, when a gift note is set. */
    recipientNoticeOrderedOn: recipientNoticeOn ? newYorkToday(orderMs) : null,
    /** Gift date (YYYY-MM-DD, New York) or null for "Send now". */
    giftDeliverOn: isIsoDate(deliverOn) ? deliverOn : null,
    message: readAttr(notes, "gift_message"),
    shipMode: parseShipMode(pick(GIFT_SEASON_ATTR.shipMode, "_gift_ship_mode")),
    token: pick(GIFT_SEASON_ATTR.token, "_gift_token"),
    // Note attributes first, line properties override (what the stylist sees).
    sizing: sizingFromAttributes([...notes, ...props]),
  };
}
