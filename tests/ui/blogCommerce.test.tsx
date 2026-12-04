import Link from "next/link";
import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const ph = vi.hoisted(() => ({
  __loaded: true,
  capture: vi.fn(),
  getFeatureFlag: vi.fn(),
  onFeatureFlags: vi.fn(),
}));
vi.mock("posthog-js", () => ({ default: ph }));

import {
  ARCHIVE_COMMERCE,
  BLOG_COMMERCE,
  END_COPY,
  LOCKED_RESERVE_END_COPY,
  RESERVE_MID_COPY,
  ROW_COPY,
  endCopyFor,
  endIntentFor,
  isGiftLead,
  isShopPage,
  primaryMoneyPage,
  productHandlesFor,
  splitRows,
} from "@/lib/blogCommerce";
import { LETTER_ISSUE_SLUGS, LETTER_MONEY_PAGE, letterMoneyPage } from "@/lib/letterIssues";
import { LEGACY_HANDLES } from "@/lib/legacyBlog";
import { BlogCommerceProvider, BlogCommerceSlot } from "@/app/blog/commerce/BlogCommerceClient";

function page() {
  return render(
    <BlogCommerceProvider slug="best-golf-polos-2026-quiet-golf-rhone" template="blog">
      <BlogCommerceSlot block="product_row_top" targetPath="/shop"><Link href="/shop/rhone-commuter-polo">test card</Link></BlogCommerceSlot>
    </BlogCommerceProvider>,
  );
}

describe("blog commerce config", () => {
  it("covers every archive post", () => {
    expect(Object.keys(ARCHIVE_COMMERCE).sort()).toEqual([...LEGACY_HANDLES].sort());
  });

  it("uses 3 to 4 products per configured post (or none on purpose)", () => {
    for (const [slug, entry] of Object.entries({ ...BLOG_COMMERCE, ...ARCHIVE_COMMERCE })) {
      const n = entry.products?.length ?? 0;
      if (slug === "best-golf-subscription-boxes-2026-compared" || slug === "greyson-vs-peter-millar-golf-comparison") continue;
      expect(n, slug).toBeGreaterThanOrEqual(3);
      expect(n, slug).toBeLessThanOrEqual(4);
    }
  });

  it("maps money pages by config, gift keyword, then category", () => {
    expect(endIntentFor("what-to-wear-private-golf-club-dress-code", "Guides", BLOG_COMMERCE["what-to-wear-private-golf-club-dress-code"])).toBe("tops");
    expect(endIntentFor("greyson-vs-peter-millar-golf-comparison", "Gear", BLOG_COMMERCE["greyson-vs-peter-millar-golf-comparison"])).toBe("reserve");
    expect(endIntentFor("golf-quarter-zip-vs-hoodie", "Gear", BLOG_COMMERCE["golf-quarter-zip-vs-hoodie"])).toBe("quarter-zips");
    expect(endIntentFor("golf-gift-guide-2026", "Guides")).toBe("gifts");
    expect(endIntentFor("a-new-gear-post", "Gear")).toBe("shop-all");
    expect(endIntentFor("pinehurst-golf-trip-packing-list-spring-2026", "Travel")).toBe("reserve-trip");
    expect(endIntentFor("a-new-craft-post", "The Craft")).toBe("reserve-club");
  });

  it("gives every configured post and Letter issue a money page", () => {
    for (const [slug, entry] of Object.entries({ ...BLOG_COMMERCE, ...ARCHIVE_COMMERCE })) {
      expect(entry.intent, slug).toBeDefined();
      expect(END_COPY[entry.intent!], slug).toBeDefined();
    }
    expect(Object.keys(LETTER_MONEY_PAGE).sort()).toEqual([...LETTER_ISSUE_SLUGS].sort());
    expect(letterMoneyPage("holiday-golf-gift-guide-mully-edit-november-2026")).toBe("gifts");
    expect(letterMoneyPage("a-future-issue")).toBe("reserve");
  });

  it("leaves the subscription comparison post as it was", () => {
    const entry = BLOG_COMMERCE["best-golf-subscription-boxes-2026-compared"];
    expect(entry).toMatchObject({ intent: "reserve", reserveMid: true, locked: true });
    expect(primaryMoneyPage("reserve", { giftLead: true, locked: true })).toBe("reserve");
    expect(endCopyFor("reserve", true)).toBe(LOCKED_RESERVE_END_COPY);
  });

  it("leads with Gift a Season from Dec 17 to Dec 24 Eastern", () => {
    expect(isGiftLead(new Date("2026-12-17T05:00:00Z"))).toBe(true); // 00:00 ET Dec 17
    expect(isGiftLead(new Date("2026-12-17T04:59:00Z"))).toBe(false); // 23:59 ET Dec 16
    expect(isGiftLead(new Date("2026-12-25T04:59:00Z"))).toBe(true); // 23:59 ET Dec 24
    expect(isGiftLead(new Date("2026-12-25T05:00:00Z"))).toBe(false);
    expect(isGiftLead(new Date("2026-12-04T17:00:00Z"))).toBe(false);
    expect(primaryMoneyPage("tops", { giftLead: true })).toBe("gift-season");
    expect(primaryMoneyPage("tops", { giftLead: false })).toBe("tops");
  });

  it("places shop pages after the bottom row and panels before it", () => {
    expect(isShopPage("vests")).toBe(true);
    expect(isShopPage("reserve-club")).toBe(false);
    expect(isShopPage("gift-season")).toBe(false);
  });

  it("collects inline /shop/<handle> links first, then config, de-duplicated", () => {
    const sections = [{ heading: "A", paragraphs: ["See the [Polo](/shop/rhone-commuter-polo) and the [shop](/shop).", "[Hat](/shop/sloat-organic-cotton-six-panel-hat)"] }];
    expect(productHandlesFor(sections, { products: ["rhone-commuter-polo", "duckhead-stretch-belt"] }))
      .toEqual(["rhone-commuter-polo", "sloat-organic-cotton-six-panel-hat", "duckhead-stretch-belt"]);
  });

  it("splits rows: top takes 4, bottom prefers the rest", () => {
    const p = (n: number) => Array.from({ length: n }, (_, i) => ({ slug: `p${i}` }));
    expect(splitRows(p(3))).toEqual({ top: p(3), bottom: p(3) });
    expect(splitRows(p(6)).bottom.map(x => x.slug)).toEqual(["p4", "p5", "p0", "p1"]);
    expect(splitRows(p(8)).bottom.map(x => x.slug)).toEqual(["p4", "p5", "p6", "p7"]);
  });

  it("copy has no em or double dashes, prices, stock or the word box", () => {
    const all = JSON.stringify([END_COPY, LOCKED_RESERVE_END_COPY, RESERVE_MID_COPY, ROW_COPY]);
    expect(all).not.toMatch(/\u2014|\u2013|--/);
    expect(all).not.toMatch(/\$\d/);
    expect(all.toLowerCase()).not.toMatch(/\bbox(es)?\b|mullybox|in stock|sold out|ships? (in|by)|deliver/);
  });

  it("Reserve copy says quarterly and Gift a Season keeps to the approved claims", () => {
    for (const key of ["reserve", "reserve-club", "reserve-trip"] as const) {
      expect(END_COPY[key].body).toContain("one curated shipment each season");
      expect(END_COPY[key].href).toBe("/subscription");
    }
    const gift = END_COPY["gift-season"];
    expect(gift.href).toBe("/lp/gift-season");
    expect(gift.body).toMatch(/his usual sizes/);
    expect(gift.body).toMatch(/update his sizes before each season/);
    expect(gift.body).toMatch(/no reveal/);
    expect(gift.body).toMatch(/pay once, up front/);
  });
});

describe("blog commerce tracking", () => {
  beforeEach(() => {
    ph.capture.mockReset();
    ph.__loaded = true;
  });

  it("renders blocks visibly with no flag lookup", () => {
    page();
    expect(screen.getByText("test card")).toBeVisible();
    expect(ph.onFeatureFlags).not.toHaveBeenCalled();
    expect(ph.getFeatureFlag).not.toHaveBeenCalled();
    expect(ph.capture).not.toHaveBeenCalledWith("blog_commerce_exposure", expect.anything(), expect.anything());
  });

  it("tracks clicks with the product handle and variant live", () => {
    page();
    screen.getByText("test card").addEventListener("click", e => e.preventDefault());
    act(() => screen.getByText("test card").click());
    expect(ph.capture).toHaveBeenCalledWith(
      "blog_cta_clicked",
      { slug: "best-golf-polos-2026-quiet-golf-rhone", variant: "live", template: "blog", block: "product_row_top", target_path: "/shop/rhone-commuter-polo", product_handle: "rhone-commuter-polo" },
      expect.anything(),
    );
  });

  it("tracks the primary end block with its placement", () => {
    render(
      <BlogCommerceProvider slug="golf-quarter-zip-vs-hoodie" template="blog">
        <BlogCommerceSlot block="end_block" placement="end_after_row" targetPath="/shop/quarter-zips"><Link href="/shop/quarter-zips">Shop quarter-zips</Link></BlogCommerceSlot>
      </BlogCommerceProvider>,
    );
    const link = screen.getByText("Shop quarter-zips");
    link.addEventListener("click", e => e.preventDefault());
    act(() => link.click());
    expect(ph.capture).toHaveBeenCalledWith(
      "blog_cta_clicked",
      { slug: "golf-quarter-zip-vs-hoodie", variant: "live", template: "blog", block: "end_block", target_path: "/shop/quarter-zips", placement: "end_after_row" },
      expect.anything(),
    );
  });

  it("still renders and sends nothing when PostHog is not loaded", () => {
    ph.__loaded = false;
    page();
    screen.getByText("test card").addEventListener("click", e => e.preventDefault());
    act(() => screen.getByText("test card").click());
    expect(screen.getByText("test card")).toBeVisible();
    expect(ph.capture).not.toHaveBeenCalled();
  });
});
