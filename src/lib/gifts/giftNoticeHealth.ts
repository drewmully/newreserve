/**
 * Daily health check for the Gift a Season recipient gift note. A note past
 * its date and still unsent is a broken promise to a buyer, so it raises an
 * ops alert (backbone_alert row + Slack, the same path the Klaviyo sync
 * report uses) and a gift_season_error event per gift in PostHog.
 * Run by /api/gifts/notice-health (daily, after noon New York). Server-only.
 * Counts, gift ids and dates only: no emails or names in the alert.
 */

import { raiseAlert } from "@/lib/events/alert";
import { getUnsentRecipientNotices, type GiftOrderDoc } from "@/lib/gifts/giftOrder";
import { captureGiftSeasonEvent } from "@/lib/gifts/giftSeasonServer";
import {
  findOverdueRecipientNotices,
  newYorkToday,
  type OverdueGiftNotice,
} from "@/lib/gifts/giftRecipientNotice";

export interface GiftNoticeHealthResult {
  ok: true;
  checked_on: string;
  unsent: number;
  overdue: number;
  past_date: number;
  today_after_noon: number;
  alerted: boolean;
  gifts: OverdueGiftNotice[];
}

export async function runGiftNoticeHealthCheck(
  nowMs: number,
  load: () => Promise<Array<{ id: string; data: GiftOrderDoc }>> = getUnsentRecipientNotices
): Promise<GiftNoticeHealthResult> {
  const docs = await load();
  const gifts = findOverdueRecipientNotices(docs, nowMs);
  const checkedOn = newYorkToday(nowMs);
  const pastDate = gifts.filter((g) => g.reason === "past_date").length;
  const todayAfterNoon = gifts.length - pastDate;

  if (gifts.length > 0) {
    const ids = gifts.slice(0, 10).map((g) => `${g.id} (${g.recipient_notice_on}, ${g.attempts} tries)`).join(", ");
    await raiseAlert({
      kind: "gift_notice_overdue",
      severity: pastDate > 0 ? "critical" : "warning",
      summary:
        `Gift notes not sent ${checkedOn}: ${gifts.length} overdue ` +
        `(${pastDate} past their date, ${todayAfterNoon} due today after noon ET). ` +
        `${ids}${gifts.length > 10 ? `, +${gifts.length - 10} more` : ""}. See /admin/gifts.`,
      detail: { checked_on: checkedOn, overdue: gifts.length, past_date: pastDate, today_after_noon: todayAfterNoon, gifts },
    });
    await Promise.allSettled(
      gifts.map((g) =>
        captureGiftSeasonEvent("gift_season_error", `gift-${g.id}`, {
          gift_order_id: g.id,
          stage: "recipient_notice_overdue",
          reason: g.reason,
          recipient_notice_on: g.recipient_notice_on,
          attempts: g.attempts,
          error: g.last_error,
        })
      )
    );
  }

  return {
    ok: true,
    checked_on: checkedOn,
    unsent: docs.length,
    overdue: gifts.length,
    past_date: pastDate,
    today_after_noon: todayAfterNoon,
    alerted: gifts.length > 0,
    gifts,
  };
}
