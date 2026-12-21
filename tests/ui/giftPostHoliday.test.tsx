/**
 * Post-Christmas switch: Christmas hero lines retire from Dec 26 00:00 ET,
 * the post-holiday state runs Dec 26 through Jan 15 ET, then evergreen.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { trackEvent } = vi.hoisted(() => ({ trackEvent: vi.fn(async () => {}) }));
vi.mock("@/lib/tracking", () => ({ trackEvent }));
vi.mock("@/lib/attribution", () => ({
  captureAttributionFromUrl: () => {},
  getStoredAttribution: () => null,
  attributionToCartAttributes: () => [],
}));
vi.mock("@/lib/firebase", () => ({ app: {}, auth: null, db: null }));
vi.mock("@/app/shop/components/ShopSeasonalHeader", () => ({ ShopSeasonalHeader: () => null }));
vi.mock("@/app/shop/components/ShopFooter", () => ({ ShopFooter: () => null }));

import {
  GIFT_CHRISTMAS_END,
  GIFT_NOTIFY_TOGGLE_SUB_AFTER,
  GIFT_NOTIFY_TOGGLE_SUB_HOLIDAY,
  GIFT_POST_CUTOFF_NOTIFY_LINE,
  GIFT_POST_HOLIDAY_COPY,
  GIFT_POST_HOLIDAY_END,
  giftHolidayState,
  giftNotifyToggleSub,
  isPastChristmas,
  isPostCutoffGiftWindow,
  parseGiftHolidayStateParam,
  resolveGiftHolidayState,
} from "@/lib/giftGuideDates";
import GiftSeasonLPClient, { PostHolidayHero } from "@/app/lp/gift-season/GiftSeasonLPClient";
import { GiftHeroStrip, GiftOrderByNote } from "@/app/shop/gifts/GiftGuide";
import { giftSeasonPanelBody } from "@/lib/blogCommerce";
import { HomeGiftAnnouncement } from "@/app/_home/SubscriptionHome";

const DEC25_2359 = new Date("2026-12-25T23:59:00-05:00");
const DEC26_0001 = new Date("2026-12-26T00:01:00-05:00");
const JAN15_2359 = new Date("2027-01-15T23:59:00-05:00");
const JAN16 = new Date("2027-01-16T00:00:00-05:00");
const JAN16_NOON = new Date("2027-01-16T12:00:00-05:00");

afterEach(() => { vi.useRealTimers(); trackEvent.mockClear(); });

describe("giftHolidayState boundaries (ET)", () => {
  it("constants are midnight ET", () => {
    expect(GIFT_CHRISTMAS_END).toBe("2026-12-26T05:00:00Z");
    expect(GIFT_POST_HOLIDAY_END).toBe("2027-01-16T05:00:00Z");
  });
  it("Dec 25 23:59 ET is still holiday", () => {
    expect(giftHolidayState(DEC25_2359)).toBe("holiday");
    expect(isPastChristmas(DEC25_2359)).toBe(false);
    expect(isPostCutoffGiftWindow(DEC25_2359)).toBe(true);
  });
  it("Dec 26 00:01 ET is post", () => {
    expect(giftHolidayState(DEC26_0001)).toBe("post");
    expect(giftHolidayState(new Date(GIFT_CHRISTMAS_END))).toBe("post");
    expect(isPastChristmas(DEC26_0001)).toBe(true);
    expect(isPostCutoffGiftWindow(DEC26_0001)).toBe(false);
  });
  it("Jan 15 23:59 ET is still post", () => {
    expect(giftHolidayState(JAN15_2359)).toBe("post");
  });
  it("Jan 16 00:00 ET on is evergreen", () => {
    expect(giftHolidayState(JAN16)).toBe("evergreen");
    expect(giftHolidayState(JAN16_NOON)).toBe("evergreen");
  });
});

describe("?holiday_state preview param", () => {
  it("parses known values only", () => {
    expect(parseGiftHolidayStateParam("post")).toBe("post");
    expect(parseGiftHolidayStateParam("evergreen")).toBe("evergreen");
    expect(parseGiftHolidayStateParam("holiday")).toBe("holiday");
    expect(parseGiftHolidayStateParam(["post", "evergreen"])).toBe("post");
    for (const v of [undefined, "", "POST1", "nope"]) expect(parseGiftHolidayStateParam(v as string)).toBeNull();
  });
  it("param overrides the clock, otherwise the clock decides", () => {
    expect(resolveGiftHolidayState(DEC25_2359, "post")).toBe("post");
    expect(resolveGiftHolidayState(JAN16, "post")).toBe("post");
    expect(resolveGiftHolidayState(DEC26_0001, undefined)).toBe("post");
    expect(resolveGiftHolidayState(DEC26_0001, "junk")).toBe("post");
    expect(resolveGiftHolidayState(JAN16, undefined)).toBe("evergreen");
  });
});

describe("post-holiday copy rules", () => {
  const { ctaHref: _c, selfHref: _s, ...visible } = GIFT_POST_HOLIDAY_COPY;
  const all = Object.values(visible).join(" ");
  it("no em dash, no box, no price, no dates or months", () => {
    expect(all).not.toMatch(/\u2014|\u2013|\bbox\b|\$|cancel|discount|% off|free shipping/i);
    expect(all).not.toMatch(/\b(Jan|January|Dec|December)\b/);
    expect(all).not.toMatch(/\d/);
  });
  it("recipient copy: no gift link promise, sizes from the giver, update mailto", () => {
    expect(GIFT_POST_HOLIDAY_COPY.headline).toBe("Your Reserve is on its way.");
    expect(GIFT_POST_HOLIDAY_COPY.body).toBe("A Mully stylist picks it in the sizes your giver shared. Need to change a size or address? Email us and we'll update it.");
    expect(GIFT_POST_HOLIDAY_COPY.cta).toBe("Update my sizes");
    expect(GIFT_POST_HOLIDAY_COPY.ctaHref).toBe("mailto:info@mymully.com?subject=Update%20my%20Mully%20gift%20sizes");
    expect(all).not.toMatch(/gift link|look for an email|ship|deliver|arriv/i);
  });
  it("self-buyer line matches the blog panel wording", () => {
    expect(GIFT_POST_HOLIDAY_COPY.selfLead).toBe("New year, new season.");
  });
  it("targets are real paths", () => {
    expect(GIFT_POST_HOLIDAY_COPY.ctaHref).toMatch(/^mailto:info@mymully\.com\?/);
    expect(GIFT_POST_HOLIDAY_COPY.selfHref).toBe("/#build");
  });
});

describe("LP hero by state", () => {
  it("post: recipient leads, gift note line retired, gift buying below", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(DEC26_0001);
    render(<GiftSeasonLPClient holidayState="post" />);
    const lead = screen.getByTestId("gift-post-holiday");
    expect(lead.querySelector("h1")!.textContent).toBe(GIFT_POST_HOLIDAY_COPY.headline);
    expect(document.querySelectorAll("h1").length).toBe(1);
    expect(screen.getByTestId("gift-hero-headline").tagName).toBe("H2");
    expect(screen.queryByTestId("gift-notify-promo")).toBeNull();
    expect(document.body.textContent).not.toContain(GIFT_POST_CUTOFF_NOTIFY_LINE);
    expect(document.body.textContent).toContain(GIFT_POST_HOLIDAY_COPY.giftLead);
    expect(screen.getByTestId("season-1")).toBeTruthy();
    const order = lead.compareDocumentPosition(screen.getByTestId("gift-hero-headline"));
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(screen.getByTestId("gift-post-holiday-recipient"));
    fireEvent.click(screen.getByTestId("gift-post-holiday-reserve"));
    expect(trackEvent).toHaveBeenCalledWith("gift_season_post_holiday_cta_clicked", expect.objectContaining({ properties: expect.objectContaining({ target: "recipient_email" }) }));
    expect(trackEvent).toHaveBeenCalledWith("gift_season_post_holiday_cta_clicked", expect.objectContaining({ properties: expect.objectContaining({ target: "reserve" }) }));
  });
  it("holiday state on Dec 26 by the clock still hides the gift note line", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(DEC26_0001);
    render(<GiftSeasonLPClient holidayState="holiday" />);
    expect(screen.queryByTestId("gift-notify-promo")).toBeNull();
  });
  it("Dec 25 23:59 still shows the gift note line", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(DEC25_2359);
    render(<GiftSeasonLPClient holidayState="holiday" />);
    expect(screen.getByTestId("gift-notify-promo").textContent).toBe(GIFT_POST_CUTOFF_NOTIFY_LINE);
    expect(screen.queryByTestId("gift-post-holiday")).toBeNull();
  });
  it("evergreen: normal page, no promo, no post block", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(JAN16_NOON);
    render(<GiftSeasonLPClient holidayState="evergreen" />);
    expect(screen.queryByTestId("gift-notify-promo")).toBeNull();
    expect(screen.queryByTestId("gift-post-holiday")).toBeNull();
    expect(screen.getByTestId("gift-hero-headline").tagName).toBe("H1");
  });
  it("PostHolidayHero renders every string", () => {
    const html = renderToStaticMarkup(<PostHolidayHero />);
    for (const k of ["eyebrow", "headline", "body", "cta", "selfLead", "selfBody", "selfCta"] as const) {
      expect(html).toContain(GIFT_POST_HOLIDAY_COPY[k].replace("'", "&#x27;"));
    }
  });
});

describe("shop gift strip, order-by note and blog panel", () => {
  it("strip and note render nothing from Dec 26 through Jan 15", () => {
    for (const now of [DEC26_0001, JAN15_2359]) {
      expect(renderToStaticMarkup(<GiftHeroStrip placement="t" tier="hub" now={now} />)).toBe("");
      expect(renderToStaticMarkup(<GiftOrderByNote now={now} />)).toBe("");
    }
  });
  it("note stays retired in evergreen; strip has no holiday line", () => {
    expect(renderToStaticMarkup(<GiftOrderByNote now={JAN16_NOON} />)).toBe("");
    const strip = renderToStaticMarkup(<GiftHeroStrip placement="t" tier="hub" now={JAN16_NOON} />);
    expect(strip).not.toMatch(/Christmas|last minute|Dec /i);
  });
  it("blog panel drops the gift note line from Dec 26", () => {
    const base = "Base.";
    expect(giftSeasonPanelBody(base, DEC25_2359)).toBe(`${base} ${GIFT_POST_CUTOFF_NOTIFY_LINE}`);
    expect(giftSeasonPanelBody(base, DEC26_0001)).toBe(base);
    expect(giftSeasonPanelBody(base, JAN16_NOON)).toBe(base);
  });
});

describe("Step 3 gift note toggle sublabel", () => {
  it("last-minute framing through Christmas Day, then the plain line", () => {
    expect(giftNotifyToggleSub(DEC25_2359)).toBe(GIFT_NOTIFY_TOGGLE_SUB_HOLIDAY);
    expect(giftNotifyToggleSub(DEC26_0001)).toBe("We email them a gift note on the day you pick.");
    expect(giftNotifyToggleSub(JAN16_NOON)).toBe(GIFT_NOTIFY_TOGGLE_SUB_AFTER);
    expect(GIFT_NOTIFY_TOGGLE_SUB_AFTER).not.toMatch(/\u2014|\bbox\b|\d|last minute/i);
  });
  it("LP renders it by state", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(DEC25_2359);
    const { unmount } = render(<GiftSeasonLPClient holidayState="holiday" />);
    expect(screen.getByTestId("gift-notify-toggle-sub").textContent).toBe(GIFT_NOTIFY_TOGGLE_SUB_HOLIDAY);
    unmount();
    // ?holiday_state=post preview on an earlier clock still shows the post line.
    render(<GiftSeasonLPClient holidayState="post" />);
    expect(screen.getByTestId("gift-notify-toggle-sub").textContent).toBe(GIFT_NOTIFY_TOGGLE_SUB_AFTER);
  });
});

describe("homepage announcement bar", () => {
  it("shows through Dec 25 23:59 ET, null in post and evergreen", () => {
    expect(renderToStaticMarkup(<HomeGiftAnnouncement now={DEC25_2359} />)).toContain("Gift a Season");
    for (const now of [DEC26_0001, JAN15_2359, JAN16, JAN16_NOON]) {
      expect(renderToStaticMarkup(<HomeGiftAnnouncement now={now} />)).toBe("");
    }
  });
});

describe("homepage Gift link", () => {
  it("targets /lp/gift-season, which renders the post-holiday state by date", () => {
    const src = readFileSync(join(process.cwd(), "src/app/_home/SubscriptionHome.tsx"), "utf8");
    expect(src).toContain('const GIFT_HREF = "/lp/gift-season";');
    expect(src).toMatch(/<a href=\{GIFT_HREF\}>Gift<\/a>/);
  });
});
