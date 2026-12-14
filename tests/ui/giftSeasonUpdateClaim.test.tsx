import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/tracking", () => ({ trackEvent: vi.fn(async () => {}) }));
vi.mock("@/lib/attribution", () => ({
  captureAttributionFromUrl: () => {},
  getStoredAttribution: () => null,
  attributionToCartAttributes: () => [],
}));
vi.mock("@/app/shop/components/ShopSeasonalHeader", () => ({ ShopSeasonalHeader: () => null }));
vi.mock("@/app/shop/components/ShopFooter", () => ({ ShopFooter: () => null }));

import GiftSeasonLPClient, { GIFT_STEPS, giftSteps, giftUpdateLine } from "@/app/lp/gift-season/GiftSeasonLPClient";
import { giftConfirmedSteps } from "@/app/lp/gift-season/confirmed/GiftSeasonConfirmedClient";
import { giftFaq, giftFaqJsonLd } from "@/lib/gifts/giftSeasonFaq";
import { GIFT_POST_CUTOFF_SEASON_SUB, GIFT_UNIVERSAL_FIT_LINE } from "@/lib/giftGuideDates";

const UPDATE = /update (their |his )?sizes/i;

describe("update-sizes claim only for 2+ season gifts", () => {
  it("universal line for 1 season or an unknown count", () => {
    expect(GIFT_UNIVERSAL_FIT_LINE).toBe("A Mully stylist picks for their fit, and size exchanges are free.");
    for (const n of [1, null, undefined, 0]) expect(giftUpdateLine(n)).toBe(GIFT_UNIVERSAL_FIT_LINE);
    expect(giftUpdateLine(2)).toBe("They can update their sizes and address before each season.");
    expect(giftUpdateLine(4)).toMatch(UPDATE);
  });

  it("how-it-works steps: static/1-season has no update claim, 2+ keeps it", () => {
    expect(JSON.stringify(GIFT_STEPS)).not.toMatch(UPDATE);
    expect(JSON.stringify(giftSteps(1))).not.toMatch(UPDATE);
    expect(JSON.stringify(giftSteps(null))).not.toMatch(UPDATE);
    expect(giftSteps(2).at(-1)!.body).toMatch(/update sizes or address before each one/);
  });

  it("FAQ, JSON-LD and the post-cutoff sub use the universal wording", () => {
    const faq = JSON.stringify(giftFaq("Order by X.")) + JSON.stringify(giftFaqJsonLd());
    expect(faq).not.toMatch(UPDATE);
    expect(faq).toMatch(/A Mully stylist picks for their fit, and size exchanges are free\./);
    expect(GIFT_POST_CUTOFF_SEASON_SUB).toBe(GIFT_UNIVERSAL_FIT_LINE);
  });

  it("confirmation steps: update link line only on multi-season gifts", () => {
    for (const shipMode of ["to_recipient", "to_purchaser"] as const) {
      expect(giftConfirmedSteps({ shipMode, seasons: 1, hasRecipientEmail: true }).join(" ")).not.toMatch(UPDATE);
    }
    expect(giftConfirmedSteps({ shipMode: "to_recipient", seasons: 2, hasRecipientEmail: true }).join(" ")).toMatch(UPDATE);
  });

  it("LP follows the picked length", () => {
    render(<GiftSeasonLPClient />);
    // Default is 4 seasons.
    expect(document.body.textContent).toMatch(/They can update their sizes and address before each season\./);
    fireEvent.click(screen.getByTestId("season-1"));
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(UPDATE);
    expect(text).toMatch(/in the sizes you pick\. A Mully stylist picks for their fit, and size exchanges are free\./);
  });
});

describe("1-season steps", () => {
  it("drops the next-seasons title on a 1-season gift", async () => {
    const { giftSteps } = await import("@/app/lp/gift-season/GiftSeasonLPClient");
    const one = giftSteps(1);
    expect(one[one.length - 1].title).toBe("Picked for their fit");
    expect(one.map(s => s.title).join(" ")).not.toMatch(/next seasons/);
    const two = giftSteps(2);
    expect(two[two.length - 1].title).toMatch(/next seasons/);
  });
});
