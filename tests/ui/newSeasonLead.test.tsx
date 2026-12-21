/**
 * s38: the new-season lead. From Dec 26 00:00 ET through Jan 15 end of day
 * ET, unlocked posts and Letter issues lead with the "new year, new season"
 * Mully Reserve panel (/subscription). The gift lead still wins through
 * Dec 24, Dec 25 shows each post's own panel, and locked posts never change.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const ph = vi.hoisted(() => ({ capture: vi.fn(), get_distinct_id: vi.fn(() => "d") }));
vi.mock("posthog-js", () => ({ default: ph }));
vi.mock("@/lib/firebase", () => ({ app: {}, auth: null, db: null }));

import {
  BLOG_COMMERCE, END_COPY, GIFT_LEAD_PAGE, NEW_SEASON_LEAD_PAGE,
  endCopyFor, endIntentFor, isGiftLead, isNewSeasonLead, isShopPage, primaryMoneyPage, type MoneyPage,
} from "@/lib/blogCommerce";
import { LETTER_ISSUE_SLUGS, letterMoneyPage } from "@/lib/letterIssues";
import { EndPanel, LetterEndCard } from "@/app/blog/commerce/BlogCommerce";
import { BlogCommerceProvider } from "@/app/blog/commerce/BlogCommerceClient";

const CUTOFF = "2026-12-14";
// Same resolution the two blog routes run at render time.
function lead(own: MoneyPage, now: Date, locked = false): MoneyPage {
  const giftLead = isGiftLead(now, CUTOFF);
  return primaryMoneyPage(own, { giftLead, newSeasonLead: isNewSeasonLead(now), locked });
}

const ET = (iso: string) => new Date(`${iso}-05:00`);

describe("new-season lead window", () => {
  it("runs Dec 26 00:00 ET through Jan 15 end of day ET", () => {
    expect(isNewSeasonLead(ET("2026-12-25T23:59:59"))).toBe(false);
    expect(isNewSeasonLead(ET("2026-12-26T00:00:00"))).toBe(true);
    expect(isNewSeasonLead(ET("2027-01-01T12:00:00"))).toBe(true);
    expect(isNewSeasonLead(ET("2027-01-15T23:59:59"))).toBe(true);
    expect(isNewSeasonLead(ET("2027-01-16T00:00:00"))).toBe(false);
    expect(isNewSeasonLead(ET("2026-12-21T12:00:00"))).toBe(false);
  });

  it("gift lead wins through Dec 24, Dec 25 is normal, Dec 26 and Jan 15 lead, Jan 16 is normal", () => {
    for (const own of ["tops", "reserve", "gifts", "shop-all"] as MoneyPage[]) {
      expect(lead(own, ET("2026-12-21T12:00:00")), own).toBe(GIFT_LEAD_PAGE);
      expect(lead(own, ET("2026-12-24T23:59:00")), own).toBe(GIFT_LEAD_PAGE);
      expect(lead(own, ET("2026-12-25T12:00:00")), own).toBe(own);
      expect(lead(own, ET("2026-12-26T00:00:00")), own).toBe(NEW_SEASON_LEAD_PAGE);
      expect(lead(own, ET("2027-01-15T23:59:00")), own).toBe(NEW_SEASON_LEAD_PAGE);
      expect(lead(own, ET("2027-01-16T00:00:00")), own).toBe(own);
    }
    // Both flags on (a preview override): the gift lead still wins.
    expect(primaryMoneyPage("tops", { giftLead: true, newSeasonLead: true })).toBe(GIFT_LEAD_PAGE);
  });

  it("locked posts keep their own panel", () => {
    const slug = "best-golf-subscription-boxes-2026-compared";
    const entry = BLOG_COMMERCE[slug];
    expect(entry.locked).toBe(true);
    const own = endIntentFor(slug, "Guides", entry);
    const page = lead(own, ET("2027-01-05T12:00:00"), true);
    expect(page).toBe("reserve");
    expect(endCopyFor(page, true).heading).not.toMatch(/New year/);
  });

  it("Letter issues lead too", () => {
    for (const slug of LETTER_ISSUE_SLUGS) {
      expect(lead(letterMoneyPage(slug), ET("2027-01-05T12:00:00")), slug).toBe(NEW_SEASON_LEAD_PAGE);
    }
  });
});

describe("new-season panel copy", () => {
  const c = END_COPY[NEW_SEASON_LEAD_PAGE];
  it("links to /subscription and sits before the bottom row like the other Reserve panels", () => {
    expect(c.href).toBe("/subscription");
    expect(isShopPage(NEW_SEASON_LEAD_PAGE)).toBe(false);
    expect(endCopyFor(NEW_SEASON_LEAD_PAGE)).toBe(c);
  });
  it("uses the CRO fit standard and the CMO description, with no banned words", () => {
    // CRO mobile copy (2026-12-21).
    expect(c.eyebrow).toBe("Mully Reserve");
    expect(c.heading).toBe("New year, new season.");
    expect(c.body).toBe("Let a Mully stylist pick your golf wardrobe for the season ahead. Mully Reserve is a quarterly golf clothing subscription, and size exchanges are free.");
    expect(c.cta).toBe("See how Mully Reserve works");
    expect(c.heading).not.toMatch(/spring/i);
    const all = JSON.stringify(c);
    expect(all).not.toMatch(/\u2014|\u2013|--|\$\d/);
    expect(all.toLowerCase()).not.toMatch(/\bbox(es)?\b|update (his|their|your) sizes|ships? (in|by)|deliver/);
  });
  it("renders in the shared EndPanel and LetterEndCard", () => {
    for (const el of [<EndPanel key="e" copy={c} placement="end_before_row" />, <LetterEndCard key="l" copy={c} />]) {
      const html = renderToStaticMarkup(<BlogCommerceProvider slug="x" template="blog">{el}</BlogCommerceProvider>);
      expect(html).toContain("New year, new season.");
      expect(html).toContain('href="/subscription"');
    }
  });
});
