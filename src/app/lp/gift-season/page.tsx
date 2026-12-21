/**
 * /lp/gift-season
 *
 * Gift a Season of Mully Reserve: prepaid 1, 2 or 4 seasons, one checkout,
 * no auto-renewal. See src/lib/gifts/giftSeason.ts for the lifecycle.
 */

import type { Metadata } from "next";
import GiftSeasonLPClient from "./GiftSeasonLPClient";
import { canonical } from "@/lib/seo";
import { fetchGiftSeasonLivePrices } from "@/lib/gifts/giftSeasonPrices";
import { isGiftSaleActive } from "@/lib/gifts/giftSeason";
import { giftFaqJsonLd } from "@/lib/gifts/giftSeasonFaq";
import { serializeJsonLd } from "@/lib/safeJsonLd";
import { resolveGiftHolidayState } from "@/lib/giftGuideDates";

export const revalidate = 300;

export const metadata: Metadata = {
  alternates: canonical("/lp/gift-season"),
  title: { absolute: "Golf Gift Subscription: Gift a Season of Mully Reserve | Mully" },
  description:
    "A prepaid golf gift subscription: 1, 2 or 4 seasons of hand-picked golf apparel in his sizes, which he can update before each season. Paid once, never renews.",
  openGraph: {
    title: "Golf Gift Subscription: Gift a Season of Mully Reserve",
    description:
      "Hand-picked golf apparel and accessories each season. Paid once, never renews.",
    images: ["/shop-redesign/lifestyle/loch-green-1600.jpg"],
  },
};

export default async function GiftSeasonLPPage({
  searchParams,
}: {
  searchParams: Promise<{ hero?: string; holiday_state?: string }>;
}) {
  const [{ hero, holiday_state }, livePrices] = await Promise.all([searchParams, fetchGiftSeasonLivePrices()]);
  // ?hero=a|b lets Drew compare hero options on the preview. Default A.
  const heroVariant = hero === "b" ? "b" : "a";
  // Decided per request on the server so SSR and hydration agree. The
  // discount itself is a Shopify automatic discount.
  const saleActive = isGiftSaleActive(Date.now());
  // Holiday state (holiday | post | evergreen) from the server clock, so SSR
  // and hydration agree. ?holiday_state=post previews the post-holiday state.
  const holidayState = resolveGiftHolidayState(new Date(), holiday_state);
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(giftFaqJsonLd()) }} />
    <GiftSeasonLPClient livePrices={livePrices} heroVariant={heroVariant} saleActive={saleActive} holidayState={holidayState} />
  </>;
}
