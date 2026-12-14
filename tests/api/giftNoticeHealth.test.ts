import { describe, it, expect, vi, beforeEach } from "vitest";

const raiseAlert = vi.fn();
const captureGiftSeasonEvent = vi.fn();

vi.mock("@/lib/events/alert", () => ({ raiseAlert: (...a: unknown[]) => raiseAlert(...a) }));
vi.mock("@/lib/gifts/giftOrder", () => ({ getUnsentRecipientNotices: vi.fn(async () => []) }));
vi.mock("@/lib/gifts/giftSeasonServer", () => ({
  captureGiftSeasonEvent: (...a: unknown[]) => captureGiftSeasonEvent(...a),
}));

import { runGiftNoticeHealthCheck } from "@/lib/gifts/giftNoticeHealth";
import type { GiftOrderDoc } from "@/lib/gifts/giftOrder";

const base = {
  gift_kind: "season",
  status: "sizing_collected",
  recipient_email: "sam@example.com",
  purchaser_email: "alex@example.com",
  recipient_notice_sent_at: null,
} as const;
const g = (id: string, extra: Record<string, unknown>) => ({ id, data: { ...base, ...extra } as unknown as GiftOrderDoc });

// Dec 17 2026, 12:30pm New York.
const at = Date.parse("2026-12-17T12:30:00-05:00");

describe("runGiftNoticeHealthCheck", () => {
  beforeEach(() => {
    raiseAlert.mockReset().mockResolvedValue(undefined);
    captureGiftSeasonEvent.mockReset().mockResolvedValue(undefined);
  });

  it("alerts once for past-date and today-after-noon notes, with no PII", async () => {
    const r = await runGiftNoticeHealthCheck(at, async () => [
      g("a", { recipient_notice_on: "2026-12-16", recipient_notice_attempts: 3, recipient_notice_last_error: "boom" }),
      g("b", { recipient_notice_on: "2026-12-17" }),
      g("c", { recipient_notice_on: "2026-12-18" }),
      g("d", { recipient_notice_on: "2026-12-10", status: "cancelled" }),
      g("e", { recipient_notice_on: "2026-12-10", recipient_notice_sent_at: 123 }),
      g("f", { recipient_notice_on: "2026-12-10", status: "errored" }),
    ]);
    expect(r).toMatchObject({ unsent: 6, overdue: 3, past_date: 2, today_after_noon: 1, alerted: true, checked_on: "2026-12-17" });
    expect(r.gifts.map((x) => x.id)).toEqual(["f", "a", "b"]);
    expect(raiseAlert).toHaveBeenCalledTimes(1);
    const alert = raiseAlert.mock.calls[0][0];
    expect(alert.kind).toBe("gift_notice_overdue");
    expect(alert.severity).toBe("critical");
    expect(alert.summary).toMatch(/3 overdue \(2 past their date, 1 due today after noon ET\)/);
    expect(JSON.stringify(alert)).not.toMatch(/@example\.com/);
    expect(captureGiftSeasonEvent).toHaveBeenCalledTimes(3);
    expect(captureGiftSeasonEvent).toHaveBeenCalledWith(
      "gift_season_error",
      "gift-a",
      expect.objectContaining({ stage: "recipient_notice_overdue", reason: "past_date", attempts: 3, error: "boom" })
    );
  });

  it("only today-after-noon is a warning", async () => {
    await runGiftNoticeHealthCheck(at, async () => [g("b", { recipient_notice_on: "2026-12-17" })]);
    expect(raiseAlert.mock.calls[0][0].severity).toBe("warning");
  });

  it("is quiet before noon New York and when nothing is overdue", async () => {
    const morning = Date.parse("2026-12-17T11:59:00-05:00");
    const r = await runGiftNoticeHealthCheck(morning, async () => [g("b", { recipient_notice_on: "2026-12-17" })]);
    expect(r).toMatchObject({ overdue: 0, alerted: false });
    const r2 = await runGiftNoticeHealthCheck(at, async () => []);
    expect(r2).toMatchObject({ overdue: 0, alerted: false });
    expect(raiseAlert).not.toHaveBeenCalled();
    expect(captureGiftSeasonEvent).not.toHaveBeenCalled();
  });
});
