import { describe, it, expect, vi, beforeEach } from "vitest";

const sendPlainText = vi.fn();
const patchGiftOrder = vi.fn();
const captureGiftSeasonEvent = vi.fn();

vi.mock("@/lib/email/resend", () => ({ sendPlainText: (...a: unknown[]) => sendPlainText(...a) }));
vi.mock("@/lib/gifts/giftOrder", () => ({
  getDueRecipientNotices: vi.fn(async () => []),
  patchGiftOrder: (...a: unknown[]) => patchGiftOrder(...a),
}));
vi.mock("@/lib/gifts/giftSeasonServer", () => ({
  captureGiftSeasonEvent: (...a: unknown[]) => captureGiftSeasonEvent(...a),
  giftEventProps: (id: string) => ({ gift_order_id: id }),
}));

import { sendDueRecipientNotices } from "@/lib/gifts/giftRecipientNoticeSend";
import type { GiftOrderDoc } from "@/lib/gifts/giftOrder";

const doc = {
  gift_kind: "season",
  status: "sizing_collected",
  recipient_email: "sam@example.com",
  recipient_first_name: "Sam",
  purchaser_first_name: "Alex",
  purchaser_email: "alex@example.com",
  gift_message: "Enjoy",
  seasons_total: 2,
  box_orders: [{ box_number: 1, shipped_at: null }],
  ship_mode: "to_recipient",
  sizing_token: "tok123",
  recipient_notice_on: "2026-12-17",
  recipient_notice_sent_at: null,
} as unknown as GiftOrderDoc;

const at = Date.parse("2026-12-17T08:00:00-05:00");

describe("sendDueRecipientNotices", () => {
  beforeEach(() => {
    sendPlainText.mockReset();
    patchGiftOrder.mockReset().mockResolvedValue(undefined);
    captureGiftSeasonEvent.mockReset().mockResolvedValue(undefined);
  });

  it("sends with an idempotency key, then stamps sent_at and captures", async () => {
    sendPlainText.mockResolvedValue("re_123");
    const r = await sendDueRecipientNotices(at, "https://mymully.com", async () => [{ id: "9", data: doc }]);
    expect(r).toMatchObject({ checked: 1, sent: 1, failed: 0 });
    const email = sendPlainText.mock.calls[0][0];
    expect(email.to).toBe("sam@example.com");
    expect(email.idempotencyKey).toBe("gift-season-recipient-notice:9");
    expect(email.dedupeKey).toBe("gift-season-recipient-notice:9:a1");
    expect(email.fromName).toBe("Drew, CEO @ Mully");
    expect(email.subject).toBe("Alex gave you 2 seasons of Mully");
    expect(email.category).toBe("gift_season_recipient_notice");
    expect(email.text).toMatch(/Alex gave you 2 seasons of Mully Reserve/);
    expect(email.text).toMatch(/https:\/\/mymully\.com\/gift-address\/tok123/);
    expect(patchGiftOrder).toHaveBeenCalledWith("9", expect.objectContaining({ recipient_notice_sent_at: expect.any(Number) }));
    expect(captureGiftSeasonEvent).toHaveBeenCalledWith("gift_season_recipient_notice_sent", "alex@example.com", expect.any(Object));
  });

  it("no update link on a 1-season gift", async () => {
    sendPlainText.mockResolvedValue("re_1");
    await sendDueRecipientNotices(at, "https://mymully.com", async () => [{ id: "9", data: { ...doc, seasons_total: 1 } }]);
    expect(sendPlainText.mock.calls[0][0].text).not.toMatch(/gift-address/);
  });

  it("does not stamp sent_at on a failure or a gated skip, and never touches status", async () => {
    sendPlainText.mockRejectedValueOnce(new Error("resend down")).mockResolvedValueOnce(null);
    const r = await sendDueRecipientNotices(at, "https://mymully.com", async () => [
      { id: "1", data: doc },
      { id: "2", data: { ...doc, recipient_notice_attempts: 1 } },
    ]);
    expect(r).toMatchObject({ sent: 0, failed: 2 });
    for (const [, patch] of patchGiftOrder.mock.calls) {
      expect(patch).not.toHaveProperty("recipient_notice_sent_at");
      expect(patch).not.toHaveProperty("status");
    }
    expect(patchGiftOrder).toHaveBeenCalledWith("1", expect.objectContaining({ recipient_notice_attempts: 1 }));
    expect(patchGiftOrder).toHaveBeenCalledWith("2", expect.objectContaining({ recipient_notice_attempts: 2 }));
  });

  it("after the last attempt: stops, writes last_error for admin/gifts, fires gift_season_error", async () => {
    sendPlainText.mockRejectedValueOnce(new Error("resend down"));
    await sendDueRecipientNotices(at, "https://mymully.com", async () => [
      { id: "3", data: { ...doc, recipient_notice_attempts: 2, last_error: null } },
    ]);
    expect(sendPlainText.mock.calls[0][0].dedupeKey).toBe("gift-season-recipient-notice:3:a3");
    expect(patchGiftOrder).toHaveBeenCalledWith(
      "3",
      expect.objectContaining({
        recipient_notice_attempts: 3,
        last_error: "Recipient gift note not sent after 3 attempts: resend down",
      })
    );
    expect(captureGiftSeasonEvent).toHaveBeenCalledWith("gift_season_error", "alex@example.com", expect.objectContaining({ stage: "recipient_notice" }));
  });

  it("survives a failed query", async () => {
    const r = await sendDueRecipientNotices(at, "https://mymully.com", async () => {
      throw new Error("firestore");
    });
    expect(r).toMatchObject({ checked: 0, sent: 0 });
  });
});
