import type { Metadata } from "next";
import { cmGiftHeroLive, formatHeroPrice, holidayGiftHeroLive } from "@/lib/homeHero";
import { fetchGiftSeasonLivePrices } from "@/lib/gifts/giftSeasonPrices";
import { maxGiftSeasonSavings } from "@/lib/gifts/giftSeason";
import {
  getCollectionProducts,
  type ShopifyProduct,
} from "@/lib/shopify";
import { ShopSeasonalHeader } from "./components/ShopSeasonalHeader";
import { ShopLanding } from "./components/ShopLanding";
import { ShopFooter } from "./components/ShopFooter";
import { SHOP_CATEGORIES } from "./shopCollections";
import { getSeasonalTheme, getShopPresentation } from "./seasonalTheme";
import { getAllPublishedPosts } from "@/app/blog/posts";
import { canonical } from "@/lib/seo";
import type { HomeHeroProps } from "./components/ShopLanding";

const SHOP_TITLE = "Shop Golf Apparel and Gear, Selected by Mully";
const SHOP_DESCRIPTION =
  "Golf apparel and gear from Rhone, Quiet Golf, Duck Head, Olydoe and more, selected by Mully. Shop individual pieces, build an outfit, and return within 30 days.";

export const metadata: Metadata = {
  title: SHOP_TITLE,
  alternates: canonical("/shop"),
  description: SHOP_DESCRIPTION,
  openGraph: { title: SHOP_TITLE, description: SHOP_DESCRIPTION, url: "/shop", siteName: "Mully", type: "website" },
  twitter: { card: "summary", title: SHOP_TITLE, description: SHOP_DESCRIPTION },
};

// ISR one hour — collection contents, product tags, and seasonal
// theme swaps all refresh on the same cadence.
export const revalidate = 3600;

export default async function ShopPage() {
  return renderShopPage();
}

/**
 * Shared renderer for /shop and the homepage. The homepage passes `homeHero`
 * to run the home_hero_dual test; /shop never does.
 */
export async function renderShopPage({ homeHero }: { homeHero?: HomeHeroProps } = {}) {
  const theme = getSeasonalTheme();
  // Holiday gift hero on "/" and "/shop": live Gift a Season prices only.
  const giftHeroOn = holidayGiftHeroLive();
  const giftPrices = giftHeroOn ? await fetchGiftSeasonLivePrices().catch(() => null) : null;
  const giftHero = giftHeroOn ? {
    giftFrom: giftPrices ? formatHeroPrice(Math.min(...Object.values(giftPrices))) : null,
    giftSavings: giftPrices ? maxGiftSeasonSavings(giftPrices) : null,
  } : null;
  const presentation = getShopPresentation();

  // Fetch each category collection independently so one 404 doesn't blank
  // the whole landing.
  const [editResult, ...settled] = await Promise.allSettled([
    getCollectionProducts("shop-all"),
    ...SHOP_CATEGORIES.map(({ handle }) => getCollectionProducts(handle)),
  ]);
  // The Edit and Shop All share Shopify's collection-default order.
  // Keep category data separate for the outfit builder and other sections.
  const editProducts = editResult.status === "fulfilled" ? editResult.value : [];
  if (editResult.status === "rejected") {
    console.error('[ShopPage] Shopify collection "shop-all" failed:', editResult.reason);
  }

  const productsByCategory: Record<string, ShopifyProduct[]> = {};
  const seen = new Set<string>();
  const merged: ShopifyProduct[] = [];

  settled.forEach((result, idx) => {
    const cat = SHOP_CATEGORIES[idx];
    if (result.status !== "fulfilled") {
      console.error(
        `[ShopPage] Shopify collection "${cat.handle}" failed:`,
        result.reason
      );
      productsByCategory[cat.handle] = [];
      return;
    }
    productsByCategory[cat.handle] = result.value;
    for (const p of result.value) {
      if (!seen.has(p.slug)) {
        seen.add(p.slug);
        merged.push(p);
      }
    }
  });
  // Newest editorial first (posts come back by publish_date desc), so the
  // homepage journal tracks what the team is publishing now.
  const journalPosts = (await getAllPublishedPosts().catch(() => []))
    .filter(p => !!p.image)
    .slice(0, 3)
    .map(({slug, title, excerpt, image, imageAlt}) => ({slug, title, excerpt, image, imageAlt}));

  return (
    <div className="min-h-screen bg-white">
      <ShopSeasonalHeader accent={theme.accent} />
      <main className="shop-main shop-main--hero pb-0">
        <ShopLanding
          products={merged}
          editProducts={editProducts}
          productsByCategory={productsByCategory}
          theme={theme}
          presentation={presentation}
          journalPosts={journalPosts}
          homeHero={homeHero}
          cmHero={cmGiftHeroLive()}
          giftHero={giftHero}
        />
      </main>

      <ShopFooter accent={theme.accent} />
    </div>
  );
}
