/**
 * GET /feeds/pinterest.xml
 *
 * Pinterest catalog feed: RSS 2.0 with the Google Shopping `g:` namespace.
 * One item per in-stock retail variant, built from the same collections /shop
 * renders and refreshed hourly from the live Storefront API.
 *
 * Contains only public catalog data. Not listed in the sitemap.
 */

import { getCollectionProducts } from "@/lib/shopify";
import { SHOP_CATEGORIES } from "@/app/shop/shopCollections";
import { mergeShopProducts } from "@/lib/chatgptFeed";
import { itemsToRss, productToItems } from "@/lib/pinterestFeed";

export const runtime = "nodejs";
export const revalidate = 3600;

export async function GET() {
  const handles = ["shop-all", ...SHOP_CATEGORIES.map((c) => c.handle)];
  const settled = await Promise.allSettled(handles.map((h) => getCollectionProducts(h)));

  // Without Shop All the feed would drop most of the catalog and Pinterest
  // would delist those pins, so fail loudly and keep the cached copy.
  if (settled[0].status === "rejected") {
    console.error("[pinterest-feed] shop-all unavailable:", settled[0].reason);
    return new Response("catalog_unavailable\n", { status: 503 });
  }

  const groups = settled.flatMap((r, i) =>
    r.status === "fulfilled" ? [{ handle: handles[i], products: r.value }] : [],
  );
  const items = mergeShopProducts(groups).flatMap(productToItems);

  return new Response(itemsToRss(items), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
