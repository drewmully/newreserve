import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import {
  ALL_GIFT_SEASON_OPTIONS,
  DEFAULT_GIFT_TIER,
  FREE_SHIPPING_THRESHOLD,
  GIFT_RESERVE_TIERS,
  GIFT_SEASON_ATTR,
  GIFT_SEASON_OPTIONS,
  GIFT_SEASON_SALE,
  GIFT_TIER_OPTIONS,
  getGiftSeasonOption,
  giftSaleBannerText,
  giftSaleDiscount,
  giftSalePrice,
  giftTierFromLineItem,
  isGiftSaleActive,
  parseGiftTier,
  seasonCountFromLineItems,
  perSeasonPrice,
  seasonSavings,
  withLivePrices,
} from "@/lib/gifts/giftSeason";
import { readGiftSeasonOrderData, giftSeasonLine } from "@/lib/gifts/giftSeasonOrderData";
import { buildGiftSeasonCart, validateGiftSeasonInput, type GiftSeasonCheckoutInput } from "@/lib/giftSeasonCheckout";
import { EMPTY_SIZING } from "@/lib/gifts/giftSizing";

const base: GiftSeasonCheckoutInput = {
  seasons: 2,
  tier: "classic",
  recipientName: "Sam",
  recipientEmail: "",
  message: "",
  sizing: { ...EMPTY_SIZING, shirt: "L" },
  shipMode: "to_recipient",
  giftToken: "abcdefghijklmnopqrstuvwxyz012345",
  lpSource: "x",
};

describe("Reserve tiers", () => {
  it("Classic then Signature, Signature default, copy and badges from config", () => {
    expect(GIFT_RESERVE_TIERS.map((t) => [t.id, t.name])).toEqual([
      ["classic", "Reserve Classic"],
      ["signature", "Reserve Signature"],
    ]);
    expect(DEFAULT_GIFT_TIER).toBe("signature");
    expect(GIFT_RESERVE_TIERS[0].line).toBe("A stylist-picked Reserve, in their sizes.");
    expect(GIFT_RESERVE_TIERS[1].line).toBe("Our fullest Reserve, with more pieces and top-shelf brands.");
    expect(GIFT_RESERVE_TIERS[1].badges).toEqual(["Most popular", "Free shipping"]);
    for (const t of GIFT_RESERVE_TIERS) expect(`${t.name} ${t.line} ${t.badges.join(" ")}`).not.toMatch(/\u2014|\bbox\b/i);
  });
  it("Classic prices, SKUs and variant ids", () => {
    expect(GIFT_TIER_OPTIONS.classic.map((o) => [o.seasons, o.price, o.sku, o.variantId])).toEqual([
      [1, 125, "RES-GIFT-C-1S", "51083668553920"],
      [2, 240, "RES-GIFT-C-2S", "51083670749376"],
      [4, 460, "RES-GIFT-C-4S", "51083670782144"],
    ]);
    expect(GIFT_SEASON_OPTIONS).toBe(GIFT_TIER_OPTIONS.signature);
    expect(GIFT_TIER_OPTIONS.signature.map((o) => o.price)).toEqual([299, 550, 1000]);
    expect(getGiftSeasonOption(4)?.sku).toBe("RES-GIFT-4S");
    expect(getGiftSeasonOption(4, "classic")?.sku).toBe("RES-GIFT-C-4S");
  });
  it("savings are computed within the tier", () => {
    const c = GIFT_TIER_OPTIONS.classic;
    expect(c.map((o) => seasonSavings(o.price, o.seasons, c[0].price))).toEqual([0, 10, 40]);
    expect(c.map((o) => perSeasonPrice(o.price, o.seasons))).toEqual([125, 120, 115]);
  });
  it("live prices apply per variant id; Classic falls back to config", () => {
    const live = withLivePrices(GIFT_TIER_OPTIONS.classic, { "51083670749376": 250 });
    expect(live.map((o) => o.price)).toEqual([125, 250, 460]);
  });
  it("parseGiftTier defaults to signature", () => {
    expect(parseGiftTier("classic")).toBe("classic");
    expect(parseGiftTier(" Classic ")).toBe("classic");
    expect(parseGiftTier("")).toBe("signature");
    expect(parseGiftTier(undefined)).toBe("signature");
  });
  it("live price fetch includes Classic ids", () => {
    expect(ALL_GIFT_SEASON_OPTIONS.map((o) => o.variantId)).toEqual(
      expect.arrayContaining(["51083668553920", "50765708886208"])
    );
    expect(ALL_GIFT_SEASON_OPTIONS.every((o) => o.variantId !== "")).toBe(true);
    const src = readFileSync(path.resolve(__dirname, "../..", "src/lib/gifts/giftSeasonPrices.ts"), "utf8");
    expect(src).toMatch(/ALL_GIFT_SEASON_OPTIONS\.map/);
  });
});

describe("Classic orders", () => {
  it("are recognized by SKU and variant id with the right season count", () => {
    expect(seasonCountFromLineItems([{ sku: "RES-GIFT-C-4S", variant_id: 1 }])).toBe(4);
    expect(seasonCountFromLineItems([{ variant_id: 51083670749376 }])).toBe(2);
    expect(seasonCountFromLineItems([{ variant_id: "gid://shopify/ProductVariant/51083668553920" }])).toBe(1);
    expect(seasonCountFromLineItems([{ sku: "RES-GIFT-X-4S", variant_id: 1 }])).toBeNull();
    expect(giftSeasonLine([{ sku: "RES-GIFT-C-2S", variant_id: 9 }])).not.toBeNull();
    expect(giftSeasonLine([{ sku: "", variant_id: 51083670782144 }])).not.toBeNull();
    // No variant id never matches anything.
    expect(giftSeasonLine([{ sku: "OTHER" }])).toBeNull();
  });
  it("tier comes from the line, then the cart attribute", () => {
    expect(giftTierFromLineItem({ sku: "RES-GIFT-C-1S" })).toBe("classic");
    expect(giftTierFromLineItem({ sku: "RES-GIFT-1S" })).toBe("signature");
    expect(giftTierFromLineItem({ variant_id: 51083670782144 })).toBe("classic");
    expect(giftTierFromLineItem({ variant_id: 50765708886208 })).toBe("signature");
    expect(giftTierFromLineItem({ sku: "OTHER", variant_id: 1 })).toBeNull();
    const cart = buildGiftSeasonCart(base);
    const notes = cart.attributes.map((a) => ({ name: a.key, value: a.value }));
    expect(readGiftSeasonOrderData({ note_attributes: notes, line_items: [{ sku: "RES-GIFT-C-2S", variant_id: 1 }] }).tier).toBe("classic");
    expect(readGiftSeasonOrderData({ note_attributes: [], line_items: [{ sku: "RES-GIFT-2S", variant_id: 1 }] }).tier).toBe("signature");
  });
  it("webhook stores gift_tier; child orders carry the tier", () => {
    const hook = readFileSync(path.resolve(__dirname, "../..", "src/app/api/webhooks/shopify/orders-paid/route.ts"), "utf8");
    expect(hook).toMatch(/gift_tier: g\.tier/);
    const srv = readFileSync(path.resolve(__dirname, "../..", "src/lib/gifts/giftSeasonServer.ts"), "utf8");
    expect(srv).toMatch(/gift-tier-\$\{tier\}/);
    expect(srv).toMatch(/GIFT_SEASON_ATTR\.tier, value: tier/);
  });
});

describe("checkout tier", () => {
  it("passes the tier as a cart attribute and uses the tier variant", () => {
    const cart = buildGiftSeasonCart(base);
    expect(cart.merchandiseId).toBe("gid://shopify/ProductVariant/51083670749376");
    const attrs = Object.fromEntries(cart.attributes.map((a) => [a.key, a.value]));
    expect(GIFT_SEASON_ATTR.tier).toBe("gift_tier");
    expect(attrs.gift_tier).toBe("classic");
    expect(attrs.gift_seasons).toBe("2");
    expect(cart.lineAttributes[0]).toEqual({ key: "Reserve", value: "Reserve Classic" });
    const sig = Object.fromEntries(buildGiftSeasonCart({ ...base, tier: undefined }).attributes.map((a) => [a.key, a.value]));
    expect(sig.gift_tier).toBe("signature");
  });
  it("validates", () => {
    expect(validateGiftSeasonInput(base)).toBeNull();
    expect(validateGiftSeasonInput({ ...base, tier: "signature" })).toBeNull();
  });
});

describe("sale display", () => {
  it("config", () => {
    expect(GIFT_SEASON_SALE).toMatchObject({ percentOff: 10, label: "Cyber Monday only", endsAt: "2026-12-01T04:59:00Z" });
    expect(giftSaleBannerText()).toBe("Cyber Monday only: 10% off any Gift a Season. Ends tonight at midnight ET.");
    expect(giftSaleBannerText()).not.toMatch(/\u2014|\bbox\b/i);
  });
  it("active only while now < endsAt", () => {
    const end = Date.parse(GIFT_SEASON_SALE.endsAt);
    expect(isGiftSaleActive(end - 1)).toBe(true);
    expect(isGiftSaleActive(end)).toBe(false);
    expect(isGiftSaleActive(end + 60_000)).toBe(false);
    expect(isGiftSaleActive(0, { ...GIFT_SEASON_SALE, percentOff: 0 })).toBe(false);
  });
  it("10% off, rounded to cents", () => {
    expect(giftSalePrice(299, 10)).toBe(269.1);
    expect(giftSalePrice(550, 10)).toBe(495);
    expect(giftSalePrice(1000, 10)).toBe(900);
    expect(giftSalePrice(125, 10)).toBe(112.5);
    expect(giftSalePrice(229.99, 10)).toBe(206.99);
    expect(giftSalePrice(299, 0)).toBe(299);
    expect(giftSaleDiscount(299, 10)).toBe(29.9);
    expect(giftSaleDiscount(460, 10)).toBe(46);
  });
  it("sale savings: n x regular 1-season price minus the sale total", () => {
    const save = (tier: "classic" | "signature", i: number) => {
      const o = GIFT_TIER_OPTIONS[tier];
      return seasonSavings(giftSalePrice(o[i].price, 10), o[i].seasons, o[0].price);
    };
    expect([save("signature", 1), save("signature", 2)]).toEqual([103, 296]);
    expect([save("classic", 1), save("classic", 2)]).toEqual([34, 86]);
  });
  it("free shipping threshold is a constant", () => {
    expect(FREE_SHIPPING_THRESHOLD).toBe(150);
    const lp = readFileSync(path.resolve(__dirname, "../..", "src/app/lp/gift-season/GiftSeasonLPClient.tsx"), "utf8");
    expect(lp).toMatch(/tier === "signature" \|\| total >= FREE_SHIPPING_THRESHOLD/);
  });
  it("page decides the sale on the server and passes a prop", () => {
    const page = readFileSync(path.resolve(__dirname, "../..", "src/app/lp/gift-season/page.tsx"), "utf8");
    expect(page).toMatch(/isGiftSaleActive\(Date\.now\(\)\)/);
    expect(page).toMatch(/saleActive=\{saleActive\}/);
  });
});
