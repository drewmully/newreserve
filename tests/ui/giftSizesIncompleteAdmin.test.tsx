import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import {
  GiftsTable,
  SizesIncompleteBanner,
  filterSizesIncomplete,
  sizesIncompleteText,
  type GiftRow,
} from "@/app/admin/gifts/GiftsTable";
import { allMissingSizing, countSizesIncomplete } from "@/lib/gifts/giftSizing";

const FULL = { shirt: "L", waist: "34", inseam: '32"', shoe: "10", glove_size: "ML", glove_hand: "Left", notes: "" };
const PARTIAL = { ...FULL, shoe: "", glove_hand: "" };

function row(id: string, extra: Partial<GiftRow> = {}): GiftRow {
  return {
    shopify_order_id: id,
    shopify_order_number: `R${id}`,
    purchaser_email: "gifter@example.com",
    purchaser_first_name: "Alex",
    recipient_email: "sam@example.com",
    recipient_first_name: "Sam",
    gift_message: null,
    deliver_on: null,
    sizing_token: "fixture",
    total_price: 550,
    currency: "USD",
    status: "season_active",
    created_at: 1,
    updated_at: 1,
    recipient_emailed_at: null,
    sizing_collected_at: null,
    first_box_shipped_at: null,
    completed_at: null,
    sizing: FULL,
    loop_subscription_id: null,
    last_error: null,
    gift_kind: "season",
    seasons_total: 2,
    boxes_dispatched: 1,
    boxes_shipped: 0,
    boxes_remaining: 2,
    next_box_number: 2,
    next_box_due_on: null,
    box_orders: [],
    continue_offer_sent_at: null,
    converted_at: null,
    converted_order_id: null,
    ...extra,
  };
}

describe("admin/gifts sizes incomplete", () => {
  it("badge lists the blank sizes with clean labels", () => {
    expect(sizesIncompleteText(row("1", { sizes_incomplete: true, missing_sizes: ["Shoe size (US)", "Glove hand"] }))).toBe(
      "Sizes incomplete: shoe size, glove hand"
    );
    // Falls back to the stored sizing when the API sent no list.
    expect(sizesIncompleteText(row("1", { sizes_incomplete: true, sizing: PARTIAL }))).toBe(
      "Sizes incomplete: shoe size, glove hand"
    );
    expect(sizesIncompleteText(row("1", { sizes_incomplete: true, sizing: { ...FULL, shirt: "" } }))).toBe(
      "Sizes incomplete: shirt size"
    );
    expect(sizesIncompleteText(row("1", { sizes_incomplete: false, sizing: PARTIAL }))).toBeNull();
    expect(sizesIncompleteText(row("1"))).toBeNull();
  });

  it("renders the badge only on flagged rows", () => {
    render(
      <GiftsTable
        orders={[
          row("1", { sizes_incomplete: true, missing_sizes: ["Shoe size (US)", "Glove hand"] }),
          row("2"),
        ]}
      />
    );
    const badges = screen.getAllByTestId("sizes-incomplete-badge");
    expect(badges).toHaveLength(1);
    expect(badges[0].textContent).toBe("Sizes incomplete: shoe size, glove hand");
  });

  it("banner shows the count, none at zero, nothing when unknown", () => {
    const { unmount } = render(<SizesIncompleteBanner count={3} />);
    const el = screen.getByTestId("gift-sizes-incomplete-count");
    expect(el.getAttribute("data-count")).toBe("3");
    expect(el.textContent).toBe("3 gifts with blank sizes");
    unmount();
    const one = render(<SizesIncompleteBanner count={1} />);
    expect(screen.getByTestId("gift-sizes-incomplete-count").textContent).toBe("1 gift with blank sizes");
    one.unmount();
    const zero = render(<SizesIncompleteBanner count={0} />);
    expect(screen.getByTestId("gift-sizes-incomplete-count").textContent).toMatch(/none/);
    zero.unmount();
    const { container } = render(<SizesIncompleteBanner count={null} />);
    expect(container.textContent).toBe("");
  });

  it("filter toggle keeps only flagged rows", () => {
    const rows = [row("1", { sizes_incomplete: true }), row("2"), row("3", { sizes_incomplete: false })];
    expect(filterSizesIncomplete(rows, false)).toHaveLength(3);
    expect(filterSizesIncomplete(rows, true).map((r) => r.shopify_order_id)).toEqual(["1"]);
  });

  it("allMissingSizing lists required then optional blanks", () => {
    expect(allMissingSizing({ shoe: "10" })).toEqual(["Shirt size", "Pant waist", "Pant inseam", "Glove size", "Glove hand"]);
    expect(allMissingSizing(FULL)).toEqual([]);
  });

  it("count unions flagged gifts with unflagged open page rows that have blanks", () => {
    const rows = [
      { shopify_order_id: "1", status: "season_active", sizes_incomplete: true }, // flagged and on page
      { shopify_order_id: "2", status: "season_active", sizes_incomplete: true }, // legacy, computed only
      { shopify_order_id: "3", status: "season_active", sizes_incomplete: false },
      { shopify_order_id: "4", status: "cancelled", sizes_incomplete: true },
      { shopify_order_id: "5", status: "completed", sizes_incomplete: true },
    ];
    expect(countSizesIncomplete(["1", "9"], rows)).toBe(3); // 1, 9 (off page), 2
    expect(countSizesIncomplete([], rows)).toBe(2);
    expect(countSizesIncomplete([], [])).toBe(0);
  });

  it("admin API computes blanks from sizing for every row, read-only", () => {
    const src = readFileSync(path.resolve(__dirname, "../..", "src/app/api/admin/gifts/route.ts"), "utf8");
    expect(src).toContain("const missingSizes = allMissingSizing(data.sizing)");
    expect(src).toContain('sizes_incomplete: data.sizes_incomplete === true || missingSizes.length > 0');
    expect(src).toContain("missing_sizes: missingSizes");
    expect(src).toContain("countSizesIncomplete(flaggedIds, orders)");
    expect(src).toContain("sizes_incomplete_count: sizesIncompleteCount");
    expect(src).not.toMatch(/shopifyGraphQL|tagsAdd|tagsRemove|\.update\(|\.set\(/);
    const page = readFileSync(path.resolve(__dirname, "../..", "src/app/admin/gifts/page.tsx"), "utf8");
    expect(page).toContain("<SizesIncompleteBanner");
    expect(page).toContain('data-testid="filter-blank-sizes"');
  });
});
