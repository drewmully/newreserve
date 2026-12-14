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
  RECIPIENT_NOTICE_FROM_NAME,
  buildRecipientNoticeSubject,
  buildRecipientNoticeText,
} from "@/lib/email/templates/giftSeasonEmails";
import { captureGiftSeasonEvent, giftEventProps } from "@/lib/gifts/giftSeasonServer";
import { seasonProgress } from "@/lib/gifts/giftSeason";

import { GIFT_NOTICE_MAX_ATTEMPTS } from "@/lib/gifts/giftRecipientNotice";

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
    const attempt = (data.recipient_notice_attempts ?? 0) + 1;
    try {
      if (seasonsTotal < 1) throw new Error("gift has no seasons_total");
      const messageId = await sendPlainText({
        to: data.recipient_email,
        subject: buildRecipientNoticeSubject({ purchaserFirstName: data.purchaser_first_name, seasonsTotal }),
        fromName: RECIPIENT_NOTICE_FROM_NAME,
        text: buildRecipientNoticeText({
          recipientFirstName: data.recipient_first_name,
          purchaserFirstName: data.purchaser_first_name,
          giftMessage: data.gift_message,
          seasonsTotal,
          shipMode: data.ship_mode ?? "to_recipient",
          // /gift-address only has something to change when seasons 2..N
          // remain; on a 1-season gift it says every season has shipped, and
          // /gift-sizing redirects season gifts there. So no link for 1 season.
          updateUrl: seasonsTotal > 1 && data.sizing_token ? `${origin}/gift-address/${data.sizing_token}` : null,
        }),
        // Resend key is stable across attempts: if a send went out but the
        // stamp failed, the retry returns the same message (24h window)
        // instead of a second email.
        idempotencyKey: `gift-season-recipient-notice:${id}`,
        // Gate send_log claim is per attempt. A thrown send leaves a "failed"
        // claim row; a stable key would make every retry a "duplicate" and
        // silently skip it. Same-attempt concurrent runs still dedupe.
        dedupeKey: `gift-season-recipient-notice:${id}:a${attempt}`,
        sendClass: "transactional",
        category: "gift_season_recipient_notice",
        tags: [
          { name: "category", value: "gift_season_recipient_notice" },
          { name: "gift_order_id", value: id },
        ],
      });
      // null = the email gate skipped it. For a transactional send that is
      // only: recipient on the suppression list (scope all), empty address,
      // or this attempt's dedupe key already claimed. Not a successful send,
      // so do not stamp; count the attempt.
      if (!messageId) throw new Error("send skipped by email gate (suppressed or duplicate claim)");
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
      const final = attempt >= GIFT_NOTICE_MAX_ATTEMPTS;
      // After the last attempt the cron stops (isRecipientNoticeDue) and the
      // gift's last_error says so, which admin/gifts shows on the row.
      const finalError = `Recipient gift note not sent after ${attempt} attempts: ${msg}`.slice(0, 500);
      await patchGiftOrder(id, {
        recipient_notice_attempts: attempt,
        recipient_notice_last_error: msg.slice(0, 500),
        ...(final
          ? { last_error: data.last_error ? `${data.last_error} | ${finalError}`.slice(0, 1000) : finalError }
          : {}),
      }).catch(() => {});
      await captureGiftSeasonEvent("gift_season_recipient_notice_failed", data.purchaser_email || `gift-${id}`, {
        gift_order_id: id,
        attempt,
        final,
        error: msg.slice(0, 200),
      });
      if (final) {
        await captureGiftSeasonEvent("gift_season_error", data.purchaser_email || `gift-${id}`, {
          gift_order_id: id,
          stage: "recipient_notice",
          error: msg.slice(0, 200),
        });
      }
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
