/**
 * Gift a Season recipient gift note sender, run by the hourly
 * /api/gifts/scheduled-send cron. Server-only.
 */

import { sendPlainText } from "@/lib/email/resend";
import {
  getDueRecipientNotices,
  patchGiftOrder,
  type GiftOrderDoc,
} from "@/lib/gifts/giftOrder";
import {
  buildRecipientNoticeSubject,
  buildRecipientNoticeText,
} from "@/lib/email/templates/giftSeasonEmails";
import { captureGiftSeasonEvent, giftEventProps } from "@/lib/gifts/giftSeasonServer";
import { seasonProgress } from "@/lib/gifts/giftSeason";

/** Season-gift recipient note: one send per due gift, stamped on success. */
export async function sendDueRecipientNotices(
  nowMs: number,
  origin: string,
  load: (nowMs: number) => Promise<Array<{ id: string; data: GiftOrderDoc }>> = getDueRecipientNotices
): Promise<{ checked: number; sent: number; failed: number; results: Array<{ id: string; ok: boolean; error?: string }> }> {
  let due: Array<{ id: string; data: GiftOrderDoc }> = [];
  try {
    due = await load(nowMs);
  } catch (err) {
    console.error("[gifts/scheduled-send] recipient notice query failed", err);
  }
  const results: Array<{ id: string; ok: boolean; error?: string }> = [];
  for (const { id, data } of due) {
    const seasonsTotal = seasonProgress(data).seasonsTotal;
    try {
      if (seasonsTotal < 1) throw new Error("gift has no seasons_total");
      const messageId = await sendPlainText({
        to: data.recipient_email,
        subject: buildRecipientNoticeSubject({ purchaserFirstName: data.purchaser_first_name }),
        text: buildRecipientNoticeText({
          recipientFirstName: data.recipient_first_name,
          purchaserFirstName: data.purchaser_first_name,
          giftMessage: data.gift_message,
          seasonsTotal,
          shipMode: data.ship_mode ?? "to_recipient",
          // /gift-address only has something to change when seasons 2..N remain.
          updateUrl: seasonsTotal > 1 && data.sizing_token ? `${origin}/gift-address/${data.sizing_token}` : null,
        }),
        idempotencyKey: `gift-season-recipient-notice:${id}`,
        sendClass: "transactional",
        category: "gift_season_recipient_notice",
        tags: [
          { name: "category", value: "gift_season_recipient_notice" },
          { name: "gift_order_id", value: id },
        ],
      });
      // null = the email gate skipped it (denied or already claimed). Not a
      // successful send, so do not stamp; count the attempt.
      if (!messageId) throw new Error("send skipped by email gate");
      const sentAt = Date.now();
      await patchGiftOrder(id, { recipient_notice_sent_at: sentAt, recipient_notice_last_error: null });
      await captureGiftSeasonEvent("gift_season_recipient_notice_sent", data.purchaser_email || `gift-${id}`, {
        ...giftEventProps(id, data),
        ship_mode: data.ship_mode ?? "to_recipient",
        recipient_notice_on: data.recipient_notice_on ?? null,
        has_message: !!data.gift_message,
      });
      results.push({ id, ok: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[gifts/scheduled-send] recipient notice failed for", id, msg);
      await patchGiftOrder(id, {
        recipient_notice_attempts: (data.recipient_notice_attempts ?? 0) + 1,
        recipient_notice_last_error: msg.slice(0, 500),
      }).catch(() => {});
      await captureGiftSeasonEvent("gift_season_recipient_notice_failed", data.purchaser_email || `gift-${id}`, {
        gift_order_id: id,
        error: msg.slice(0, 200),
      });
      results.push({ id, ok: false, error: msg });
    }
  }
  return {
    checked: due.length,
    sent: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
}
