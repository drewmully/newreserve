import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const trackEvent = vi.fn(async () => {});
vi.mock("@/lib/tracking", () => ({ trackEvent: (...a: unknown[]) => trackEvent(...(a as [])) }));
vi.mock("@/lib/attribution", () => ({
  captureAttributionFromUrl: () => {},
  getStoredAttribution: () => null,
  attributionToCartAttributes: () => [],
}));
vi.mock("@/app/shop/components/ShopSeasonalHeader", () => ({ ShopSeasonalHeader: () => null }));
vi.mock("@/app/shop/components/ShopFooter", () => ({ ShopFooter: () => null }));
vi.mock("next/image", () => ({
  default: (p: { alt: string }) => <span data-alt={p.alt} />,
}));

import GiftSeasonLPClient from "@/app/lp/gift-season/GiftSeasonLPClient";

describe("Gift a Season LP: Email them a gift note", () => {
  it("is off by default; on makes the email required, shows a New York date input and true copy", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // 9pm ET Dec 16 = Dec 17 UTC; the picker must still start on Dec 16.
    vi.setSystemTime(new Date("2026-12-17T02:00:00Z"));
    render(<GiftSeasonLPClient />);
    const toggle = screen.getByTestId("gift-notify-toggle") as HTMLInputElement;
    expect(toggle.checked).toBe(false);
    expect(screen.queryByTestId("gift-notify-date")).toBeNull();
    expect((screen.getByTestId("gift-recipient-email") as HTMLInputElement).required).toBe(false);

    fireEvent.change(screen.getByPlaceholderText("Their first name"), { target: { value: "Sam" } });
    fireEvent.click(toggle);
    const date = screen.getByTestId("gift-notify-date") as HTMLInputElement;
    expect(date.value).toBe("2026-12-16");
    expect(date.min).toBe("2026-12-16");
    expect(date.max).toBe("2027-02-14");
    expect((screen.getByTestId("gift-recipient-email") as HTMLInputElement).required).toBe(true);
    const copy = screen.getByTestId("gift-notify-copy").textContent ?? "";
    expect(copy).toMatch(/We email Sam a note on the date you pick, letting them know 4 seasons of Mully Reserve are theirs\./);
    expect(copy).toMatch(/ships to the address you enter at checkout/);
    expect(copy).not.toMatch(/\u2014|\bbox\b|\$|days/);

    fireEvent.click(screen.getByTestId("ship-mode-to_purchaser"));
    expect(screen.getByTestId("gift-notify-copy").textContent).toMatch(/ships to you, at the address you enter at checkout/);
    expect(trackEvent).toHaveBeenCalledWith("gift_season_notify_toggled", expect.anything());
    vi.useRealTimers();
  });

  it("post-cutoff hero line shows after the order-by date and scrolls to Step 3", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-15T10:00:00-05:00"));
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    render(<GiftSeasonLPClient />);
    const promo = screen.getByTestId("gift-notify-promo");
    expect(promo.textContent).toBe("Giving it last minute? Email them a gift note on the day you pick.");
    expect(promo.getAttribute("data-gift-notify-promo")).toBe("hero");
    fireEvent.click(promo);
    expect(trackEvent).toHaveBeenCalledWith("gift_season_notify_promo_click", expect.objectContaining({ properties: expect.objectContaining({ placement: "hero" }) }));
    expect(scroll).toHaveBeenCalled();
    expect((scroll.mock.contexts[0] as HTMLElement).getAttribute("data-testid")).toBe("gift-season-details");
    vi.useRealTimers();
  });

  it("no hero line before the order-by date", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T10:00:00-05:00"));
    render(<GiftSeasonLPClient />);
    expect(screen.queryByTestId("gift-notify-promo")).toBeNull();
    vi.useRealTimers();
  });
});
