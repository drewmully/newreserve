/**
 * s31: gift surfaces before and after the Christmas order-by date
 * (GIFT_SHIP_BY.standardOrderBy, 2026-12-14 end of day ET). After the cutoff
 * no surface may say "Dec 14", "December 14", "order by", "arrive by
 * Christmas" or "Christmas delivery".
 */
import { act, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShopAnnouncementBar } from "@/app/shop/components/ShopAnnouncementBar";
import { HomeGiftHero } from "@/app/shop/components/HomeGiftHero";
import { GiftFaqs, GiftHeroStrip, GiftOrderByNote, GiftReminders } from "@/app/shop/gifts/GiftGuide";
import { RestockChristmasNote } from "@/app/shop/gifts/RestockChristmasNote";
import { faqJsonLd } from "@/app/shop/gifts/jsonLd";
import { giftGuideFaqs } from "@/lib/giftGuide";
import { holidayGiftHeroLive } from "@/lib/homeHero";
import { isGiftLead } from "@/lib/blogCommerce";
import { giftSeasonTimingLine } from "@/lib/gifts/giftSeasonConfig";
import { giftFaq, giftFaqJsonLd } from "@/lib/gifts/giftSeasonFaq";

vi.mock("@/lib/tracking", () => ({ trackEvent: vi.fn() }));
vi.mock("@/lib/firebase", () => ({ app: {}, auth: null, db: null }));

const BEFORE = new Date("2026-12-14T17:00:00Z");
const AFTER = new Date("2026-12-15T06:00:00Z");
const STALE = /Dec(ember)? 14|order by|arrive by Christmas|Christmas delivery/i;

afterEach(() => { vi.useRealTimers(); });

describe("announcement bar", () => {
  it("shows the order-by line before the cutoff", () => {
    render(<ShopAnnouncementBar now={BEFORE} />);
    expect(screen.getByText("Order by Dec 14 for Christmas")).toBeInTheDocument();
  });
  it("drops it after the cutoff", () => {
    const { container } = render(<ShopAnnouncementBar now={AFTER} />);
    expect(container.textContent).not.toMatch(STALE);
    expect(screen.getByText("Ships from Mully Fulfillment")).toBeInTheDocument();
  });
  it("re-checks on the shopper's clock when no clock is passed", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(AFTER);
    const { container } = render(<ShopAnnouncementBar />);
    expect(container.textContent).not.toMatch(STALE);
    expect(container.textContent).toContain("Buy 2, take 15% off one");
  });
});

describe("gift guide (/shop/gifts)", () => {
  it("order-by note: dated before, Gift a Season after", () => {
    expect(renderToStaticMarkup(<GiftOrderByNote now={BEFORE} />)).toContain("Order in-stock pieces by Mon, Dec 14 for Christmas delivery.");
    const after = renderToStaticMarkup(<GiftOrderByNote now={AFTER} />);
    expect(after).not.toMatch(STALE);
    expect(after).toContain("Give a season of Mully Reserve.");
    expect(after).toContain("A Mully stylist picks for their fit, and size exchanges are free.");
    expect(after).not.toMatch(/update (their|his) sizes/);
    expect(after).not.toMatch(/business days|ships? in/i);
  });
  it("hero strip: dated before, Gift a Season after", () => {
    expect(renderToStaticMarkup(<GiftHeroStrip placement="t" tier="hub" now={BEFORE} />)).toContain("Order in-stock pieces by Mon, Dec 14 for Christmas delivery");
    const after = renderToStaticMarkup(<GiftHeroStrip placement="t" tier="hub" now={AFTER} />);
    expect(after).not.toMatch(STALE);
    expect(after).toContain("Give a season of Mully Reserve.");
  });
  it("reminder signup hides after the cutoff", () => {
    expect(renderToStaticMarkup(<GiftReminders tier="hub" placement="t" now={BEFORE} />)).toMatch(/Dec 14/);
    expect(renderToStaticMarkup(<GiftReminders tier="hub" placement="t" now={AFTER} />)).toBe("");
  });
  it("FAQ and FAQ JSON-LD drop the dated question after the cutoff", () => {
    expect(giftGuideFaqs(BEFORE).map((f) => f.q)).toContain("When do I need to order for Christmas delivery?");
    expect(JSON.stringify(faqJsonLd(BEFORE))).toMatch(/Dec 14/);
    expect(JSON.stringify(giftGuideFaqs(AFTER))).not.toMatch(STALE);
    expect(JSON.stringify(faqJsonLd(AFTER))).not.toMatch(STALE);
    expect(renderToStaticMarkup(<GiftFaqs now={AFTER} />)).not.toMatch(STALE);
    expect(giftGuideFaqs(AFTER).length).toBe(giftGuideFaqs(BEFORE).length - 1);
  });
  it("restock card note drops after the cutoff", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(BEFORE);
    const before = render(<RestockChristmasNote />);
    expect(before.container.textContent).toBe("May not arrive by Christmas.");
    before.unmount();
    vi.setSystemTime(AFTER);
    const after = render(<RestockChristmasNote />);
    expect(after.container.textContent).toBe("");
  });
});

describe("home and shop hero", () => {
  it("holiday gift hero ends at the cutoff", () => {
    expect(holidayGiftHeroLive(BEFORE)).toBe(true);
    expect(holidayGiftHeroLive(AFTER)).toBe(false);
  });
  it("HomeGiftHero swaps to its fallback on the client after the cutoff", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(AFTER);
    const props = { page: "home" as const, fallback: <p>photo hero</p>, giftFrom: null, giftSavings: null, guidePhotos: [], backgroundDesktop: "/a.jpg", backgroundMobile: "/b.jpg" };
    let out!: ReturnType<typeof render>;
    act(() => { out = render(<HomeGiftHero {...props} />); });
    expect(out.container.textContent).toBe("photo hero");
  });
});

describe("Gift a Season (/lp/gift-season) and blog gift lead", () => {
  const raw = "2026-12-14";
  it("timing line: dated before, no date after", () => {
    expect(giftSeasonTimingLine({ now: BEFORE.getTime(), raw })).toMatch(/^Order by December 14 for it to arrive by Christmas\./);
    expect(giftSeasonTimingLine({ now: AFTER.getTime(), raw })).not.toMatch(STALE);
    expect(JSON.stringify(giftFaq(giftSeasonTimingLine({ now: AFTER.getTime(), raw })))).not.toMatch(STALE);
  });
  it("FAQ JSON-LD never carries the timing answer", () => {
    expect(JSON.stringify(giftFaqJsonLd())).not.toMatch(STALE);
  });
  it("blog gift lead stops after the cutoff unless last-minute is ready, and keeps leading now that it is", () => {
    expect(isGiftLead(BEFORE, raw)).toBe(true);
    expect(isGiftLead(AFTER, raw, false)).toBe(false);
    expect(isGiftLead(AFTER, raw)).toBe(true);
  });
});
