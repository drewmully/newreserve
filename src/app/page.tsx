import type { Metadata } from "next";
import { renderShopPage, metadata as shopMetadata } from "./shop/page";
import { getReserveQuarterlyPrice } from "@/lib/shopify";
import { SHOPIFY_MEMBERSHIP_PLANS } from "@/lib/membershipConfig";
import { formatHeroPrice, homeBfHeroLive } from "@/lib/homeHero";
import { fetchGiftSeasonLivePrices } from "@/lib/gifts/giftSeasonPrices";
import { maxGiftSeasonSavings } from "@/lib/gifts/giftSeason";
import ShopLayout from "./shop/layout";
import { SITE_URL, canonical } from "@/lib/seo";
export const revalidate = 3600;

const HOME_TITLE = "Mully | Golf Apparel and Mully Reserve Styling Subscription";

export const metadata: Metadata = {
  ...shopMetadata,
  title: HOME_TITLE,
  alternates: canonical("/"),
  openGraph: { title: HOME_TITLE, description: shopMetadata.description ?? undefined, url: `${SITE_URL}/`, siteName: "Mully", type: "website" },
  twitter: { card: "summary", title: HOME_TITLE, description: shopMetadata.description ?? undefined },
};

// Organization and WebSite structured data now render sitewide from the
// root layout (src/lib/brandJsonLd.ts).

export default async function Home() {
  const member = SHOPIFY_MEMBERSHIP_PLANS.member;
  const [quarterly, giftPrices] = await Promise.all([
    getReserveQuarterlyPrice(member.merchandiseId, member.sellingPlanGid),
    fetchGiftSeasonLivePrices(),
  ]);
  const reservePrice = formatHeroPrice(quarterly);
  // Only show a savings number when it comes from live Shopify prices.
  const giftSavings = giftPrices ? maxGiftSeasonSavings(giftPrices) : null;
  return <ShopLayout>{await renderShopPage({ homeHero: { reservePrice, giftSavings, bfHero: homeBfHeroLive() } })}</ShopLayout>;
}
