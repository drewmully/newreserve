import { describe, expect, it } from "vitest";

import { dropsRestockingCards, splitRows, splitRowsNoRepeat, withoutRestocking } from "@/lib/blogCommerce";

const inStock = { slug: "vest", variants: [{ availableForSale: true, currentlyNotInStock: false }] };
const restock = { slug: "towel", variants: [{ availableForSale: true, currentlyNotInStock: true }] };
const mixed = { slug: "polo", variants: [{ availableForSale: true, currentlyNotInStock: true }, { availableForSale: true, currentlyNotInStock: false }] };

const BEFORE = new Date("2026-12-15T04:59:00Z"); // 23:59 ET Dec 14, order-by day
const AFTER = new Date("2026-12-15T05:01:00Z"); // 00:01 ET Dec 15
const XMAS_EVE_LATE = new Date("2026-12-25T04:00:00Z"); // 23:00 ET Dec 24
const DEC_26 = new Date("2026-12-26T17:00:00Z");

describe("gift posts drop Restocking cards after the gift cutoff", () => {
  it("applies only to gift posts, from the order-by date through Dec 24 ET", () => {
    expect(dropsRestockingCards("gifts", BEFORE)).toBe(false);
    expect(dropsRestockingCards("gifts", AFTER)).toBe(true);
    expect(dropsRestockingCards("gift-season", AFTER)).toBe(true);
    expect(dropsRestockingCards("gifts", XMAS_EVE_LATE)).toBe(true);
    expect(dropsRestockingCards("gifts", DEC_26)).toBe(false);
    for (const page of ["reserve", "tops", "outerwear", "shop-all", "reserve-trip"] as const) {
      expect(dropsRestockingCards(page, AFTER)).toBe(false);
    }
  });

  it("?gift_cutoff=1 preview forces it on gift posts only", () => {
    expect(dropsRestockingCards("gifts", BEFORE, true)).toBe(true);
    expect(dropsRestockingCards("tops", BEFORE, true)).toBe(false);
  });

  it("drops only restock-only products (the card's Restocking label check) and keeps order", () => {
    expect(withoutRestocking([inStock, restock, mixed], true).map(p => p.slug)).toEqual(["vest", "polo"]);
    expect(withoutRestocking([inStock, restock, mixed], false).map(p => p.slug)).toEqual(["vest", "towel", "polo"]);
  });

  it("an all-Restocking row ends up empty, so ProductRow hides it", () => {
    const rows = splitRows(withoutRestocking([restock, { ...restock, slug: "towel-2" }], true));
    expect(rows.top).toEqual([]);
    expect(rows.bottom).toEqual([]);
  });

  it("does not mutate the input", () => {
    const list = [inStock, restock];
    withoutRestocking(list, true);
    expect(list).toHaveLength(2);
  });

  it("gift-cutoff rows: the bottom row never repeats top-row cards, and is empty when nothing new is left", () => {
    const mk = (n: number) => Array.from({ length: n }, (_, i) => ({ slug: `p${i}` }));
    expect(splitRowsNoRepeat(mk(1))).toEqual({ top: [{ slug: "p0" }], bottom: [] });
    expect(splitRowsNoRepeat(mk(4)).bottom).toEqual([]);
    expect(splitRowsNoRepeat(mk(5)).bottom.map(p => p.slug)).toEqual(["p4"]);
    expect(splitRowsNoRepeat(mk(10)).bottom.map(p => p.slug)).toEqual(["p4", "p5", "p6", "p7"]);
    expect(splitRowsNoRepeat(mk(6)).top).toEqual(splitRows(mk(6)).top);
    // splitRows itself still refills the bottom row from the top elsewhere.
    expect(splitRows(mk(1)).bottom).toEqual([{ slug: "p0" }]);
  });
});
