import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import {
  GIFT_NOTICE_MAX_DAYS,
  addDaysIso,
  giftNoticeDateBounds,
  isIsoDate,
  isRecipientNoticeDue,
  isValidGiftNoticeDate,
  newYorkParts,
  readGiftNoticeOn,
  recipientNoticeOverdueReason,
  findOverdueRecipientNotices,
  type GiftNoticeDocLike,
} from "@/lib/gifts/giftRecipientNotice";
import { buildGiftSeasonCart, validateGiftSeasonInput, type GiftSeasonCheckoutInput } from "@/lib/giftSeasonCheckout";
import { readGiftSeasonOrderData } from "@/lib/gifts/giftSeasonOrderData";
import { EMPTY_SIZING } from "@/lib/gifts/giftSizing";
import { buildRecipientNoticeSubject, buildRecipientNoticeText } from "@/lib/email/templates/giftSeasonEmails";
import { GIFT_NOTIFY_TOGGLE_SUB_HOLIDAY, GIFT_POST_CUTOFF_NOTIFY_LINE } from "@/lib/giftGuideDates";
import { fromHeader, FROM } from "@/lib/email/resend";
import { giftConfirmedSteps } from "@/app/lp/gift-season/confirmed/GiftSeasonConfirmedClient";

// Eastern standard time (UTC-05:00) in December; EDT (UTC-04:00) in summer.
const est = (iso: string) => Date.parse(`${iso}-05:00`);
const edt = (iso: string) => Date.parse(`${iso}-04:00`);

describe("newYorkParts", () => {
  it("uses the New York calendar date, not UTC", () => {
    // 03:30Z on Dec 17 is still 10:30pm Dec 16 in New York.
    expect(newYorkParts(Date.parse("2026-12-17T03:30:00Z"))).toEqual({ date: "2026-12-16", hour: 22 });
    expect(newYorkParts(est("2026-12-17T00:00:00"))).toEqual({ date: "2026-12-17", hour: 0 });
    expect(newYorkParts(est("2026-12-17T23:59:59"))).toEqual({ date: "2026-12-17", hour: 23 });
  });
  it("handles daylight time", () => {
    expect(newYorkParts(edt("2027-07-04T07:00:00"))).toEqual({ date: "2027-07-04", hour: 7 });
    expect(newYorkParts(Date.parse("2027-07-04T10:59:00Z"))).toEqual({ date: "2027-07-04", hour: 6 });
  });
});

describe("date bounds", () => {
  it("min is today in New York, max is +60 days", () => {
    const at = Date.parse("2026-12-17T02:00:00Z"); // Dec 16, 9pm ET
    expect(giftNoticeDateBounds(at)).toEqual({ min: "2026-12-16", max: addDaysIso("2026-12-16", GIFT_NOTICE_MAX_DAYS) });
    expect(GIFT_NOTICE_MAX_DAYS).toBe(60);
    expect(addDaysIso("2026-12-16", 60)).toBe("2027-02-14");
  });
  it("validates shape and range", () => {
    const at = est("2026-12-16T12:00:00");
    expect(isValidGiftNoticeDate("2026-12-16", at)).toBe(true);
    expect(isValidGiftNoticeDate("2027-02-14", at)).toBe(true);
    expect(isValidGiftNoticeDate("2027-02-15", at)).toBe(false);
    expect(isValidGiftNoticeDate("2026-12-15", at)).toBe(false);
    expect(isValidGiftNoticeDate("2026-02-30", at)).toBe(false);
    expect(isIsoDate("12/16/2026")).toBe(false);
  });
});

describe("isRecipientNoticeDue", () => {
  const doc: GiftNoticeDocLike = {
    gift_kind: "season",
    status: "sizing_collected",
    recipient_email: "sam@example.com",
    recipient_notice_on: "2026-12-17",
    recipient_notice_sent_at: null,
  };
  it("waits until 7am New York on the date", () => {
    expect(isRecipientNoticeDue(doc, est("2026-12-17T06:59:59"))).toBe(false);
    expect(isRecipientNoticeDue(doc, est("2026-12-17T07:00:00"))).toBe(true);
    expect(isRecipientNoticeDue(doc, est("2026-12-17T23:15:00"))).toBe(true);
  });
  it("is not due the evening before, even when UTC has rolled over", () => {
    // 2026-12-17T04:15Z = Dec 16, 11:15pm ET.
    expect(isRecipientNoticeDue(doc, Date.parse("2026-12-17T04:15:00Z"))).toBe(false);
    // 2026-12-17T12:15Z = Dec 17, 7:15am ET.
    expect(isRecipientNoticeDue(doc, Date.parse("2026-12-17T12:15:00Z"))).toBe(true);
  });
  it("past dates are due after 7am, not before", () => {
    expect(isRecipientNoticeDue(doc, est("2026-12-20T03:00:00"))).toBe(false);
    expect(isRecipientNoticeDue(doc, est("2026-12-20T09:00:00"))).toBe(true);
  });
  it("same-day order (last minute): due on the next run even before 7am", () => {
    const sameDay = { ...doc, recipient_notice_ordered_on: "2026-12-17" };
    // Ordered 1am Dec 17 for Dec 17: the 2:15am run sends it.
    expect(isRecipientNoticeDue(sameDay, est("2026-12-17T02:15:00"))).toBe(true);
    // Ordered 11:30pm Dec 16 for Dec 16: the 12:15am Dec 17 run sends it.
    const lateNight = { ...doc, recipient_notice_on: "2026-12-16", recipient_notice_ordered_on: "2026-12-16" };
    expect(isRecipientNoticeDue(lateNight, est("2026-12-17T00:15:00"))).toBe(true);
    expect(isRecipientNoticeDue(lateNight, est("2026-12-16T23:15:00"))).toBe(true);
  });
  it("future-dated and pre-order dates keep the 7am rule", () => {
    // Picked Dec 17 on Dec 15: waits for 7am Dec 17.
    const ahead = { ...doc, recipient_notice_ordered_on: "2026-12-15" };
    expect(isRecipientNoticeDue(ahead, est("2026-12-17T00:15:00"))).toBe(false);
    expect(isRecipientNoticeDue(ahead, est("2026-12-17T06:15:00"))).toBe(false);
    expect(isRecipientNoticeDue(ahead, est("2026-12-17T07:15:00"))).toBe(true);
    // Dated before the order (cart left open past midnight): 7am rule.
    const before = { ...doc, recipient_notice_on: "2026-12-16", recipient_notice_ordered_on: "2026-12-17" };
    expect(isRecipientNoticeDue(before, est("2026-12-17T01:15:00"))).toBe(false);
    expect(isRecipientNoticeDue(before, est("2026-12-17T07:15:00"))).toBe(true);
    // Never before the date itself.
    expect(isRecipientNoticeDue({ ...doc, recipient_notice_ordered_on: "2026-12-17" }, est("2026-12-16T23:15:00"))).toBe(false);
  });
  it("older docs fall back to created_at for the order day", () => {
    const legacy = { ...doc, created_at: est("2026-12-17T01:00:00") };
    expect(isRecipientNoticeDue(legacy, est("2026-12-17T02:15:00"))).toBe(true);
    const earlier = { ...doc, created_at: est("2026-12-15T12:00:00") };
    expect(isRecipientNoticeDue(earlier, est("2026-12-17T02:15:00"))).toBe(false);
  });
  it("skips sent, cancelled, errored, no-email, non-season and exhausted docs", () => {
    const at = est("2026-12-17T08:00:00");
    expect(isRecipientNoticeDue({ ...doc, recipient_notice_sent_at: 1 }, at)).toBe(false);
    expect(isRecipientNoticeDue({ ...doc, status: "cancelled" }, at)).toBe(false);
    expect(isRecipientNoticeDue({ ...doc, status: "errored" }, at)).toBe(false);
    expect(isRecipientNoticeDue({ ...doc, recipient_email: "" }, at)).toBe(false);
    expect(isRecipientNoticeDue({ ...doc, gift_kind: "subscription" }, at)).toBe(false);
    expect(isRecipientNoticeDue({ ...doc, recipient_notice_on: null }, at)).toBe(false);
    expect(isRecipientNoticeDue({ ...doc, recipient_notice_attempts: 3 }, at)).toBe(false);
    expect(isRecipientNoticeDue({ ...doc, status: "season_active", recipient_notice_attempts: 2 }, at)).toBe(true);
  });
});

const SIZES = { ...EMPTY_SIZING, shirt: "L", pants: "32", shorts: "32", shoe: "10" };
const base: GiftSeasonCheckoutInput = {
  seasons: 4,
  recipientName: "Sam",
  recipientEmail: "Sam@Example.com",
  message: "Merry Christmas",
  sizing: SIZES as GiftSeasonCheckoutInput["sizing"],
  shipMode: "to_recipient",
  giftToken: "abcdefghijklmnopqrstuvwxyz012345",
  lpSource: "lp_gift_season",
};

describe("checkout: gift note", () => {
  const at = est("2026-12-16T12:00:00");
  it("off by default: no notify attributes, email still optional", () => {
    const sizedOk = validateGiftSeasonInput({ ...base, recipientEmail: "" }, at);
    const cart = buildGiftSeasonCart(base);
    expect(cart.attributes.find((a) => a.key.startsWith("gift_notify"))).toBeUndefined();
    expect(cart.lineAttributes.find((a) => a.key === "Gift note")).toBeUndefined();
    // Whatever else validation says, it is not about the gift note.
    expect(sizedOk ?? "").not.toMatch(/gift note|send date/);
  });
  it("on: email required and valid, date within today..+60 in New York", () => {
    const on = { ...base, notifyRecipient: true, notifyOn: "2026-12-17" };
    const baseline = validateGiftSeasonInput(base, at);
    expect(validateGiftSeasonInput(on, at)).toBe(baseline);
    expect(validateGiftSeasonInput({ ...on, recipientEmail: " " }, at)).toBe("Add their email so we can send the gift note.");
    expect(validateGiftSeasonInput({ ...on, recipientEmail: "sam@" }, at)).toBe("Check the recipient's email.");
    expect(validateGiftSeasonInput({ ...on, notifyOn: "" }, at)).toMatch(/send date/);
    expect(validateGiftSeasonInput({ ...on, notifyOn: "2026-12-15" }, at)).toMatch(/send date/);
    expect(validateGiftSeasonInput({ ...on, notifyOn: "2027-02-15" }, at)).toMatch(/60 days/);
    expect(validateGiftSeasonInput({ ...on, notifyOn: "2027-02-14" }, at)).toBe(baseline);
    // 9pm ET Dec 16 is Dec 17 UTC: today (Dec 16) is still allowed.
    expect(validateGiftSeasonInput({ ...on, notifyOn: "2026-12-16" }, Date.parse("2026-12-17T02:00:00Z"))).toBe(baseline);
  });
  it("on: cart attributes and a readable line property", () => {
    const cart = buildGiftSeasonCart({ ...base, notifyRecipient: true, notifyOn: "2026-12-17" });
    const attrs = Object.fromEntries(cart.attributes.map((a) => [a.key, a.value]));
    expect(attrs.gift_notify_recipient).toBe("true");
    expect(attrs.gift_notify_on).toBe("2026-12-17");
    expect(attrs.gift_recipient_email).toBe("sam@example.com");
    expect(cart.lineAttributes).toContainEqual({ key: "Gift note", value: "Emailed to recipient December 17" });
  });
  it("on without an email or date adds nothing", () => {
    for (const extra of [{ recipientEmail: "" }, { notifyOn: "" }, { notifyOn: "bad" }]) {
      const cart = buildGiftSeasonCart({ ...base, notifyRecipient: true, notifyOn: "2026-12-17", ...extra });
      expect(cart.attributes.find((a) => a.key.startsWith("gift_notify"))).toBeUndefined();
    }
  });
});

describe("orders-paid: recipient_notice_on", () => {
  const notes = (extra: Array<{ name: string; value: string }>) => [
    { name: "gift_recipient_email", value: "sam@example.com" },
    ...extra,
  ];
  const orderAt = "2026-12-16T21:00:00-05:00";
  it("reads the opt-in date", () => {
    const g = readGiftSeasonOrderData({
      created_at: orderAt,
      note_attributes: notes([
        { name: "gift_notify_recipient", value: "true" },
        { name: "gift_notify_on", value: "2026-12-20" },
      ]),
      line_items: [],
    });
    expect(g.recipientNoticeOn).toBe("2026-12-20");
    expect(g.recipientNoticeOrderedOn).toBe("2026-12-16");
    expect(readGiftSeasonOrderData({ created_at: orderAt, note_attributes: notes([]), line_items: [] }).recipientNoticeOrderedOn).toBeNull();
  });
  it("null when not opted in or no email; order day (NY) when the date is bad; capped at +60", () => {
    const at = Date.parse(orderAt);
    expect(readGiftNoticeOn(notes([]), "sam@example.com", at)).toBeNull();
    expect(readGiftNoticeOn(notes([{ name: "gift_notify_recipient", value: "true" }]), "", at)).toBeNull();
    expect(readGiftNoticeOn(notes([{ name: "gift_notify_recipient", value: "true" }]), "sam@example.com", at)).toBe("2026-12-16");
    expect(
      readGiftNoticeOn(
        notes([
          { name: "gift_notify_recipient", value: "true" },
          { name: "gift_notify_on", value: "2027-06-01" },
        ]),
        "sam@example.com",
        at
      )
    ).toBe("2027-02-14");
  });
  it("orders-paid stores recipient_notice_on and a null sent_at", () => {
    const src = readFileSync(path.resolve(__dirname, "../..", "src/app/api/webhooks/shopify/orders-paid/route.ts"), "utf8");
    expect(src).toMatch(/recipient_notice_on: g\.recipientNoticeOn,/);
    expect(src).toMatch(/recipient_notice_sent_at: null,/);
    expect(src).toMatch(/recipient_notice_ordered_on: g\.recipientNoticeOrderedOn,/);
  });
});

describe("recipient gift note email", () => {
  const args = {
    recipientFirstName: "Sam",
    purchaserFirstName: "Alex",
    giftMessage: "Merry Christmas, see you on the course.",
    seasonsTotal: 4,
    shipMode: "to_recipient" as const,
    updateUrl: "https://mymully.com/gift-address/tok",
  };
  it("plain and warm, from the purchaser, with the note and season count from data", () => {
    expect(buildRecipientNoticeSubject(args)).toBe("Alex gave you 4 seasons of Mully");
    expect(buildRecipientNoticeSubject({ ...args, seasonsTotal: 1 })).toBe("Alex gave you a season of Mully");
    expect(buildRecipientNoticeSubject({ purchaserFirstName: null, seasonsTotal: 4 })).toBe("You have a gift from Mully");
    const t = buildRecipientNoticeText(args);
    expect(t).toMatch(/^Hi Sam,/);
    expect(t).toMatch(/Alex gave you 4 seasons of Mully Reserve\./);
    expect(t).toMatch(/A note from Alex:\n\nMerry Christmas, see you on the course\./);
    expect(t).toMatch(/A Mully stylist picks each season for you, based on your sizes\./);
    expect(t).not.toMatch(/hand-picked/);
    expect(t).toMatch(/\nYour first Reserve ships to you\.\n/);
    expect(t).toMatch(/gift-address\/tok\n\nSize exchanges are free\./);
    expect(t).toMatch(/Drew \/ CEO, Mully$/);
    expect(t).toMatch(/https:\/\/mymully\.com\/gift-address\/tok/);
    const single = buildRecipientNoticeText({ ...args, seasonsTotal: 1, updateUrl: null });
    expect(single).toMatch(/gave you a season of Mully Reserve\./);
    expect(single).toMatch(/Size exchanges are free\./);
    expect(single).not.toMatch(/http/);
    expect(buildRecipientNoticeText({ ...args, shipMode: "to_purchaser" })).toMatch(/\nAlex will hand you the first one\.\n/);
    expect(buildRecipientNoticeText({ ...args, purchaserFirstName: null, shipMode: "to_purchaser" })).toMatch(
      /\nThe person who gave it will hand you the first one\.\n/
    );
  });
  it("copy rules: no em dashes, no box, no prices, no timelines", () => {
    for (const t of [
      buildRecipientNoticeText(args),
      buildRecipientNoticeText({ ...args, purchaserFirstName: null, giftMessage: null, shipMode: "to_purchaser" }),
      buildRecipientNoticeSubject(args),
      buildRecipientNoticeSubject({ ...args, seasonsTotal: 1 }),
    ]) {
      expect(t).not.toMatch(/\u2014|--|\bbox(es)?\b|\$\d|\d+ ?(business )?days|arrive|deliver/i);
    }
  });
});

describe("confirmation page step", () => {
  it("mentions the gift note date only when opted in", () => {
    const off = giftConfirmedSteps({ shipMode: "to_recipient", seasons: 2, hasRecipientEmail: true });
    const on = giftConfirmedSteps({ shipMode: "to_recipient", seasons: 2, hasRecipientEmail: true, notifyOn: "2026-12-17", recipientName: "Sam" });
    expect(on[0]).toBe("We email Sam your gift note on December 17.");
    expect(on.slice(1)).toEqual(off);
  });
});

describe("LP copy", () => {
  const lp = readFileSync(path.resolve(__dirname, "../..", "src/app/lp/gift-season/GiftSeasonLPClient.tsx"), "utf8");
  it("has the opt-in, a New York date input and truthful copy", () => {
    expect(lp).toMatch(/Email them a gift note/);
    expect(lp).toMatch(/type="date"/);
    expect(lp).toMatch(/min=\{giftNoticeDateBounds\(now\)\.min\}/);
    expect(lp).toMatch(/max=\{giftNoticeDateBounds\(now\)\.max\}/);
    expect(lp).toMatch(/a note on the date you pick/);
    expect(lp).toMatch(/ships to the address you enter at checkout/);
    expect(lp).toMatch(/validateGiftSeasonInput\(input\)/);
    expect(lp).toMatch(/giftNotifyToggleSub\(/);
    expect(GIFT_NOTIFY_TOGGLE_SUB_HOLIDAY).toMatch(/We let them know it's theirs\./);
  });
  it("post-cutoff hero line: cutoff helper, no dates or prices, tracked", () => {
    expect(GIFT_POST_CUTOFF_NOTIFY_LINE).toBe("Giving it last minute? Email them a gift note on the day you pick.");
    expect(GIFT_POST_CUTOFF_NOTIFY_LINE).not.toMatch(/\d|\$|\u2014|\bbox\b/i);
    // Through Christmas Day only (s36 post-Christmas switch retires it from Dec 26 ET).
    expect(lp).toMatch(/holidayState === "holiday" && isPostCutoffGiftWindow\(new Date\(now\)\) \?/);
    expect(lp).toMatch(/data-gift-notify-promo="hero"/);
    expect(lp).toMatch(/trackEvent\("gift_season_notify_promo_click"/);
  });
});

describe("sender override", () => {
  it("default From is unchanged; fromName keeps the address and is quoted", () => {
    expect(FROM).toBe("Mully <info@mymully.com>");
    expect(fromHeader()).toBe(FROM);
    expect(fromHeader("  ")).toBe(FROM);
    expect(fromHeader("Drew, CEO @ Mully")).toBe('"Drew, CEO @ Mully" <info@mymully.com>');
    expect(fromHeader('a"b\r\nc')).toBe('"abc" <info@mymully.com>');
  });
});

describe("recipientNoticeOverdueReason (daily health check)", () => {
  const doc = { gift_kind: "season", status: "sizing_collected", recipient_notice_sent_at: null };
  const ny = (s: string) => Date.parse(`${s}-05:00`);

  it("flags a note dated before today in New York", () => {
    expect(recipientNoticeOverdueReason({ ...doc, recipient_notice_on: "2026-12-16" }, ny("2026-12-17T00:30:00"))).toBe("past_date");
  });

  it("flags a note dated today only from noon New York", () => {
    const d = { ...doc, recipient_notice_on: "2026-12-17" };
    expect(recipientNoticeOverdueReason(d, ny("2026-12-17T11:59:00"))).toBeNull();
    expect(recipientNoticeOverdueReason(d, ny("2026-12-17T12:00:00"))).toBe("today_after_noon");
    // 4:30am UTC Dec 18 is still Dec 17 in New York.
    expect(recipientNoticeOverdueReason(d, Date.parse("2026-12-18T04:30:00Z"))).toBe("today_after_noon");
  });

  it("ignores future, sent, cancelled, non-season and dateless gifts; counts errored", () => {
    const now = ny("2026-12-17T15:00:00");
    expect(recipientNoticeOverdueReason({ ...doc, recipient_notice_on: "2026-12-18" }, now)).toBeNull();
    expect(recipientNoticeOverdueReason({ ...doc, recipient_notice_on: "2026-12-16", recipient_notice_sent_at: 1 }, now)).toBeNull();
    expect(recipientNoticeOverdueReason({ ...doc, recipient_notice_on: "2026-12-16", status: "cancelled" }, now)).toBeNull();
    expect(recipientNoticeOverdueReason({ ...doc, recipient_notice_on: "2026-12-16", gift_kind: "subscription" }, now)).toBeNull();
    expect(recipientNoticeOverdueReason({ ...doc, recipient_notice_on: null }, now)).toBeNull();
    expect(recipientNoticeOverdueReason({ ...doc, recipient_notice_on: "2026-12-16", status: "errored" }, now)).toBe("past_date");
  });

  it("findOverdueRecipientNotices lists ids, dates and attempts only, oldest first", () => {
    const now = ny("2026-12-17T15:00:00");
    const out = findOverdueRecipientNotices(
      [
        { id: "x", data: { ...doc, recipient_notice_on: "2026-12-17", recipient_email: "a@b.co" } },
        { id: "y", data: { ...doc, recipient_notice_on: "2026-12-15", recipient_notice_attempts: 3, recipient_notice_last_error: "e" } },
        { id: "z", data: { ...doc, recipient_notice_on: "2026-12-20" } },
      ],
      now
    );
    expect(out).toEqual([
      { id: "y", recipient_notice_on: "2026-12-15", reason: "past_date", status: "sizing_collected", attempts: 3, last_error: "e" },
      { id: "x", recipient_notice_on: "2026-12-17", reason: "today_after_noon", status: "sizing_collected", attempts: 0, last_error: null },
    ]);
  });
});
