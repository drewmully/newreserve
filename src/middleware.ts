import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { recoverShopifyPath } from "@/lib/shopifyPathRecovery";
import { vercelClientIp } from "@/lib/vercelClientIp";

const MAINTENANCE_MODE = process.env.MAINTENANCE_MODE === "true";

/**
 * Route consolidation (2026-09-18):
 *
 *   /                → curated shop
 *   /subscription    → preserved subscription LP (ConsultQuizFirstClient)
 *   /lp/consult      → 301 to /subscription
 *   /lp/discover     → 301 to /subscription
 *   /lp/subscription → 301 to /subscription
 *   /reserve/founders → 301 to /subscription (2026-12-04: stale May launch page
 *                       with old pricing; CMO approved)
 *   /choose-plan, /mulligan, /shop/reserve-member → 301 to /subscription
 *   /shop/reserve-member-gift → 301 to /lp/gift-season
 *                       (2026-12-04 stale pages audit: legacy plan, reactivation
 *                       and Reserve product pages with retired copy and pricing)
 *
 * Rationale (data over 30 days):
 *   - /lp/consult inline_quiz arm: 1.70% session→CTA click (winner)
 *   - /lp/consult modal_quiz arm:  0.97%
 *   - /lp/discover:                1.17% (but 41.4% reveal→CTA vs 24.5% for
 *                                  inline_quiz — the tier discount picker
 *                                  drove the closer, so that mechanic moved
 *                                  into the reveal page for everyone)
 *   - /lp/subscription:            30 sessions/30d, negligible
 *
 * The mr_ab bucket cookie is retired — there is no longer a variant split.
 *
 * Query params (utm_*, gclid, gbraid, wbraid, fbclid, …) are preserved on
 * every redirect so paid attribution survives the hop.
 */

const CONSOLIDATED_LP_PATHS = new Set([
  "/lp/consult",
  "/lp/discover",
  "/lp/subscription",
  "/reserve/founders",
  "/choose-plan",
  "/mulligan",
  // Exact handle on the shared /shop/[slug] PDP route; other handles untouched.
  "/shop/reserve-member",
]);

/** Retired pages whose replacement is not /subscription. Exact paths only. */
const RETIRED_PATH_REDIRECTS: Record<string, string> = {
  // Legacy $300 gift product; Gift a Season replaces it.
  "/shop/reserve-member-gift": "/lp/gift-season",
};

/** Mullybox is proxied to its own app (next.config rewrites). The proxy hop loses the visitor's Vercel geo headers,
 *  so pass country, region and the visitor's IP on, signed with MULLYBOX_PROXY_KEY so the app only trusts them from this site. */
function mullyboxForward(request: NextRequest) {
  const h = new Headers(request.headers);
  // Never forward these from the browser: only this hop sets them, and only alongside the proxy key.
  h.delete("x-mb-geo-country"); h.delete("x-mb-geo-region"); h.delete("x-mb-client-ip"); h.delete("x-mb-proxy-key");
  const key = process.env.MULLYBOX_PROXY_KEY;
  if (key) {
    h.set("x-mb-geo-country", request.headers.get("x-vercel-ip-country") ?? "");
    h.set("x-mb-geo-region", request.headers.get("x-vercel-ip-country-region") ?? "");
    const ip = vercelClientIp(request);
    if (ip) h.set("x-mb-client-ip", ip);
    h.set("x-mb-proxy-key", key);
  }
  return NextResponse.next({ request: { headers: h } });
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/mullybox" || pathname.startsWith("/mullybox/")) return mullyboxForward(request);

  // ─── Maintenance mode short-circuit ───
  if (MAINTENANCE_MODE) {
    if (
      pathname === "/maintenance" ||
      pathname.startsWith("/_next") ||
      pathname.startsWith("/favicon")
    ) {
      return NextResponse.next();
    }
    return NextResponse.rewrite(new URL("/maintenance", request.url));
  }

  // Consolidated subscription LP paths retain their original funnel.
  // Preserve any query params so utm_*/gclid/fbclid survive the redirect.
  // Also handle trailing slash variants (/lp/consult/).
  const normalized = pathname.endsWith("/") && pathname.length > 1
    ? pathname.slice(0, -1)
    : pathname;

  if (CONSOLIDATED_LP_PATHS.has(normalized)) {
    const url = request.nextUrl.clone();
    url.pathname = "/subscription";
    url.search = search;
    return NextResponse.redirect(url, 301);
  }

  const retiredTarget = RETIRED_PATH_REDIRECTS[normalized];
  if (retiredTarget) {
    const url = request.nextUrl.clone();
    url.pathname = retiredTarget;
    url.search = search;
    return NextResponse.redirect(url, 301);
  }

  // The Shopify redirect theme's custom rule "/ > /dashboard?tab=shop" is a
  // prefix match, so every Shopify URL arrives here mangled, for example
  // /dashboard?tab=shopproducts/<handle>?variant=1. Recover the real path.
  if (normalized === "/dashboard") {
    const recovered = recoverShopifyPath(request.nextUrl.searchParams.get("tab"));
    if (recovered) {
      const url = request.nextUrl.clone();
      url.pathname = recovered.pathname;
      url.searchParams.delete("tab");
      recovered.params.forEach((value, key) => url.searchParams.set(key, value));
      return NextResponse.redirect(url, 301);
    }
  }

  // /home is a retired alias of the homepage; redirect permanently so search
  // engines consolidate it onto /.
  if (normalized === "/home") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.searchParams.delete("tab");
    return NextResponse.redirect(url, 308);
  }

  // Keep old bookmarks functional, but retire the dashboard entry points.
  if (normalized === "/dashboard") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.searchParams.delete("tab");
    return NextResponse.redirect(url, 307);
  }

  return NextResponse.next();
}

export const config = {
  // mullybox: proxied to the Mullybox app (MULLYBOX_ORIGIN), which runs its own middleware.
  matcher: ["/((?!api/webhooks|mullybox).*)", "/mullybox", "/mullybox/((?!_next/).*)"],
};
