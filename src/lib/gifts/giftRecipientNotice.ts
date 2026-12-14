/**
 * Gift a Season "email them a gift note": the purchaser opts in on
 * /lp/gift-season, picks a send date (America/New_York calendar date), and
 * the hourly /api/gifts/scheduled-send cron emails the recipient once that
 * date has arrived in New York and it is 7am or later there.
 *
 * Pure and client-safe (no Firebase imports), so the LP, the checkout
 * builder, orders-paid and the cron share the same date math and tests.
 */

export const GIFT_NOTICE_TZ = "America/New_York";
/** Earliest New York hour the cron sends a due note. */
export const GIFT_NOTICE_SEND_HOUR = 7;
/** Latest pickable send date, in days after today (New York). */
export const GIFT_NOTICE_MAX_DAYS = 60;

/** Cart attribute keys (become order note_attributes). */
export const GIFT_NOTICE_ATTR = {
  notify: "gift_notify_recipient",
  on: "gift_notify_on",
} as const;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Calendar date (YYYY-MM-DD) and 0..23 hour in New York at `nowMs`. */
export function newYorkParts(nowMs: number): { date: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: GIFT_NOTICE_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(nowMs));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    hour: Number(get("hour")) % 24,
  };
}

export function newYorkToday(nowMs: number): string {
  return newYorkParts(nowMs).date;
}

/** A real calendar date in YYYY-MM-DD form. */
export function isIsoDate(s: string | null | undefined): s is string {
  if (!s || !ISO_DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** min/max for the LP date input (New York calendar). */
export function giftNoticeDateBounds(nowMs: number): { min: string; max: string } {
  const min = newYorkToday(nowMs);
  return { min, max: addDaysIso(min, GIFT_NOTICE_MAX_DAYS) };
}

export function isValidGiftNoticeDate(iso: string, nowMs: number): boolean {
  if (!isIsoDate(iso)) return false;
  const { min, max } = giftNoticeDateBounds(nowMs);
  return iso >= min && iso <= max;
}

/** The fields of a gift_orders doc the due check reads. */
export interface GiftNoticeDocLike {
  gift_kind?: string | null;
  status?: string | null;
  recipient_email?: string | null;
  recipient_notice_on?: string | null;
  recipient_notice_sent_at?: number | null;
  recipient_notice_attempts?: number | null;
  /** New York date the order was placed (YYYY-MM-DD). */
  recipient_notice_ordered_on?: string | null;
  /** Doc creation (ms); fallback for the order date on older docs. */
  created_at?: number | null;
}

/** Stop retrying a note the email gate keeps skipping or that keeps failing. */
export const GIFT_NOTICE_MAX_ATTEMPTS = 3;

/**
 * True when the season gift's recipient note should go out now: a notice
 * date on or before today in New York, not sent yet, a recipient email, and
 * a live gift. Timing:
 *   - Dated the same New York day the order was placed (the last-minute
 *     case): due on the next hourly run, any hour, so an 11:30pm order for
 *     "today" goes out at 12:15am rather than waiting for 7am.
 *   - Any other date (picked ahead, or a date before the order day): 7am
 *     New York or later.
 */
export function isRecipientNoticeDue(doc: GiftNoticeDocLike, nowMs: number): boolean {
  if (doc.gift_kind !== "season") return false;
  if (doc.status === "cancelled" || doc.status === "errored") return false;
  if (doc.recipient_notice_sent_at) return false;
  if (!doc.recipient_email || !doc.recipient_email.includes("@")) return false;
  if (!isIsoDate(doc.recipient_notice_on)) return false;
  if ((doc.recipient_notice_attempts ?? 0) >= GIFT_NOTICE_MAX_ATTEMPTS) return false;
  const ny = newYorkParts(nowMs);
  if (doc.recipient_notice_on > ny.date) return false;
  const orderedOn = isIsoDate(doc.recipient_notice_ordered_on)
    ? doc.recipient_notice_ordered_on
    : doc.created_at
      ? newYorkToday(doc.created_at)
      : null;
  if (orderedOn && doc.recipient_notice_on === orderedOn) return true;
  return ny.hour >= GIFT_NOTICE_SEND_HOUR;
}

/**
 * The notice date to store from order note_attributes. Null unless the
 * purchaser opted in and gave a recipient email. A missing or malformed date
 * falls back to the order day in New York (send on the next due run). Past
 * dates are kept as-is: they are already due.
 */
export function readGiftNoticeOn(
  notes: Array<{ name: string; value: string }> | null | undefined,
  recipientEmail: string | null | undefined,
  orderMs: number
): string | null {
  const find = (k: string) =>
    (notes ?? []).find((a) => a.name?.toLowerCase() === k)?.value?.trim() ?? "";
  if (find(GIFT_NOTICE_ATTR.notify).toLowerCase() !== "true") return null;
  if (!recipientEmail || !recipientEmail.includes("@")) return null;
  const on = find(GIFT_NOTICE_ATTR.on);
  if (isIsoDate(on)) {
    // Never further out than the LP allows (guards a tampered cart).
    const cap = addDaysIso(newYorkToday(orderMs), GIFT_NOTICE_MAX_DAYS);
    return on > cap ? cap : on;
  }
  return newYorkToday(orderMs);
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "December 17" for a YYYY-MM-DD. */
export function noticeDateLabel(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** New York hour after which a note dated today and still unsent is late. */
export const GIFT_NOTICE_OVERDUE_HOUR = 12;

export type GiftNoticeOverdueReason = "past_date" | "today_after_noon";

/**
 * A promised gift note that should have gone out and has not: a season gift
 * that is not cancelled, recipient_notice_sent_at unset, and either
 *   - recipient_notice_on before today in New York, or
 *   - recipient_notice_on today and it is noon or later in New York.
 * Errored gifts and notes that used up their retries still count (the buyer
 * was promised a note either way). Returns null when not overdue.
 */
export function recipientNoticeOverdueReason(
  doc: Pick<GiftNoticeDocLike, "gift_kind" | "status" | "recipient_notice_on" | "recipient_notice_sent_at">,
  nowMs: number
): GiftNoticeOverdueReason | null {
  if (doc.gift_kind !== "season") return null;
  if (doc.status === "cancelled") return null;
  if (doc.recipient_notice_sent_at) return null;
  if (!isIsoDate(doc.recipient_notice_on)) return null;
  const ny = newYorkParts(nowMs);
  if (doc.recipient_notice_on < ny.date) return "past_date";
  if (doc.recipient_notice_on === ny.date && ny.hour >= GIFT_NOTICE_OVERDUE_HOUR) return "today_after_noon";
  return null;
}

export interface OverdueGiftNotice {
  id: string;
  recipient_notice_on: string;
  reason: GiftNoticeOverdueReason;
  status: string | null;
  attempts: number;
  last_error: string | null;
}

/** Overdue notes from a list of gift docs, oldest date first. No PII. */
export function findOverdueRecipientNotices(
  docs: Array<{ id: string; data: GiftNoticeDocLike & { recipient_notice_last_error?: string | null } }>,
  nowMs: number
): OverdueGiftNotice[] {
  const out: OverdueGiftNotice[] = [];
  for (const { id, data } of docs) {
    const reason = recipientNoticeOverdueReason(data, nowMs);
    if (!reason) continue;
    out.push({
      id,
      recipient_notice_on: data.recipient_notice_on as string,
      reason,
      status: data.status ?? null,
      attempts: data.recipient_notice_attempts ?? 0,
      last_error: data.recipient_notice_last_error ? data.recipient_notice_last_error.slice(0, 200) : null,
    });
  }
  return out.sort((a, b) => a.recipient_notice_on.localeCompare(b.recipient_notice_on) || a.id.localeCompare(b.id));
}
