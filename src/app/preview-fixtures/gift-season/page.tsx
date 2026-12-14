/**
 * /preview-fixtures/gift-season?view=address|address-purchaser|address-update|address-done|continue|admin|card
 *
 * Preview and local QA only (404 in production). Renders the Gift a Season
 * /gift-address page, continue offer, printable card and admin season view with sample data,
 * because Vercel previews have no Firestore credentials. Nothing here reads
 * or writes real data.
 */

import { notFound } from "next/navigation";
import type { Metadata } from "next";
import GiftAddressClient from "@/app/gift-address/[token]/GiftAddressClient";
import GiftCardView from "@/app/gift-card/[token]/GiftCardView";
import GiftContinueClient from "@/app/gift-continue/[token]/GiftContinueClient";
import {
  GiftsTable,
  NoticeOverdueBanner,
  SizesIncompleteBanner,
  type GiftRow,
} from "@/app/admin/gifts/GiftsTable";
import { seasonProgress } from "@/lib/gifts/giftSeason";
import { giftContinueLead } from "@/lib/email/templates/giftRecipient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 2, 15, 0);

function seasonRow(
  id: string,
  seasons: 1 | 2 | 4,
  price: number,
  shippedCount: number,
  orderedCount: number,
  extra: Partial<GiftRow> = {}
): GiftRow {
  const first = shippedCount > 0 ? NOW - 200 * DAY : null;
  const box_orders = Array.from({ length: orderedCount }, (_, i) => ({
    box_number: i + 1,
    shopify_order_id: i === 0 ? id : String(Number(id) + i * 111),
    shopify_order_name: i === 0 ? `#R${id.slice(-4)}` : `#R${Number(id.slice(-4)) + i * 111}`,
    created_at: (first ?? NOW - 3 * DAY) + i * 91 * DAY,
    due_on: i === 0 ? null : new Date((first ?? NOW) + i * 91 * DAY).toISOString().slice(0, 10),
    shipped_at: i < shippedCount ? (first ?? NOW) + i * 91 * DAY + 2 * DAY : null,
  }));
  const p = seasonProgress({ seasons_total: seasons, box_orders, first_box_shipped_at: first });
  return {
    shopify_order_id: id,
    shopify_order_number: `R${id.slice(-4)}`,
    purchaser_email: "gifter@example.com",
    purchaser_first_name: "Alex",
    recipient_email: "sam@example.com",
    recipient_first_name: "Sam",
    gift_message: "Happy holidays. See you on the first tee.",
    deliver_on: null,
    sizing_token: "fixture-token-not-real",
    total_price: price,
    currency: "USD",
    status: shippedCount === 0 ? "sizing_collected" : p.boxesRemaining === 0 ? "completed" : "season_active",
    created_at: NOW - 210 * DAY,
    updated_at: NOW,
    recipient_emailed_at: null,
    sizing_collected_at: NOW - 204 * DAY,
    first_box_shipped_at: first,
    completed_at: null,
    sizing: { shirt: "L", waist: "34", inseam: '32"', shoe: "10.5", glove_size: "ML", glove_hand: "Left", notes: "" },
    loop_subscription_id: null,
    last_error: null,
    gift_kind: "season",
    seasons_total: p.seasonsTotal,
    boxes_dispatched: p.boxesDispatched,
    boxes_shipped: p.boxesShipped,
    boxes_remaining: p.boxesRemaining,
    next_box_number: p.nextBoxNumber,
    next_box_due_on: p.nextBoxDueOn,
    box_orders,
    continue_offer_sent_at: null,
    converted_at: null,
    converted_order_id: null,
    ...extra,
  };
}

export default async function GiftSeasonFixturesPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const { view = "sizing" } = await searchParams;

  if (view === "card") {
    return (
      <GiftCardView
        recipientFirstName="Sam"
        purchaserFirstName="Alex"
        giftMessage="Happy holidays. See you on the first tee."
        seasonsTotal={4}
        addressUrl="https://mymully.com/gift-address/fixture-token-not-real"
      />
    );
  }
  if (view.startsWith("address")) {
    const update = view === "address-update";
    return (
      <GiftAddressClient
        token="fixture-token-not-real-000000"
        recipientFirstName="Sam"
        purchaserFirstName="Alex"
        seasonsTotal={4}
        nextSeason={view === "address-done" ? null : 2}
        nextDueLabel="March 4"
        existingAddress={
          update
            ? { first_name: "Sam", last_name: "Lee", address1: "12 Elm St", address2: "", city: "Austin", province_code: "TX", zip: "78701", country_code: "US", phone: "" }
            : null
        }
        existingSizing={{ shirt: "L", waist: "34", inseam: '32"', shoe: "10.5", glove_size: "ML", glove_hand: "Left", notes: "" }}
        askEmail={!update}
        by={view === "address-purchaser" ? "purchaser" : "recipient"}
        fixture
      />
    );
  }
  if (view === "continue") {
    return (
      <GiftContinueClient
        giftOrderId="fixture"
        recipientFirstName="Sam"
        recipientEmail="sam@example.com"
        purchaserFirstName="Alex"
        seasonsTotal={4}
        lead={giftContinueLead({ seasonsTotal: 4, purchaserFirstName: "Alex", finalDueOn: "2027-09-01" })}
        alreadyMember={false}
      />
    );
  }
  if (view === "admin") {
    const rows: GiftRow[] = [
      seasonRow("6100000000001", 4, 1000, 3, 4, {
        continue_offer_sent_at: NOW - 1 * DAY,
        ship_mode: "to_recipient",
        next_address_line: "Sam Lee, 12 Elm St, Austin, TX 78701",
        address_source: "parent_order",
      }),
      seasonRow("6100000000002", 2, 550, 1, 1, {
        ship_mode: "to_purchaser",
        address_needed: true,
        address_request_sent_at: NOW - 20 * DAY,
        recipient_first_name: "Jordan",
      }),
      seasonRow("6100000000003", 1, 299, 0, 1, { ship_mode: "to_purchaser", recipient_email: "" }),
      seasonRow("6100000000004", 2, 550, 0, 1, {
        ship_mode: "to_recipient",
        recipient_first_name: "Chris",
        next_address_line: "Chris Park, 4 Pine Rd, Denver, CO 80202",
        sizing: { shirt: "M", waist: "32", inseam: '30"', shoe: "", glove_size: "M", glove_hand: "", notes: "" },
        sizes_incomplete: true,
        missing_sizes: ["Shoe size (US)", "Glove hand"],
      }),
    ];
    return (
      <div className="min-h-screen bg-cream">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <h1 className="font-serif text-2xl text-obsidian mb-1">Gift Orders (fixture)</h1>
          <p className="text-xs text-charcoal/55 mb-5">Sample data. Preview only.</p>
          <div className="flex flex-wrap items-baseline gap-x-4">
            <NoticeOverdueBanner count={0} />
            <SizesIncompleteBanner count={rows.filter((r) => r.sizes_incomplete).length} />
          </div>
          <GiftsTable orders={rows} initiallyExpanded="6100000000002" />
        </div>
      </div>
    );
  }
  notFound();
}
