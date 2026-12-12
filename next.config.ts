import type { NextConfig } from "next";
// Old Shopify-era URLs (blog, /pages, /collections, /policies) mapped to live
// pages. Source: mully/mully-seo-geo/redirect-map.csv (SEO recovery s01, s02).
import legacyRedirects from "./src/lib/legacyRedirects.json";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  // Keep OAuth popup flows (Firebase Google sign-in) functional.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Cross-Origin-Resource-Policy", value: "same-site" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains; preload",
  },
];

const mullyboxOrigin = (process.env.MULLYBOX_ORIGIN || "").replace(/\/$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // Phase 1a: serve the authored Style Game HTML as a static asset. This avoids
  // React hydration altering the quiz's self-contained inline scripts.
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/lp/stylegame",
          destination: "/lp/stylegame/index.html",
        },
        // Mullybox 2.0 lives in its own app (drewmully/mullybox-2, built with
        // NEXT_BASE_PATH=/mullybox). Set MULLYBOX_ORIGIN to its production
        // deployment (e.g. https://mullybox-prod.vercel.app) to serve it at
        // www.mymully.com/mullybox. Unset means no rewrite.
        ...(mullyboxOrigin
          ? [
              { source: "/mullybox", destination: `${mullyboxOrigin}/mullybox` },
              { source: "/mullybox/:path*", destination: `${mullyboxOrigin}/mullybox/:path*` },
            ]
          : []),
      ],
    };
  },
  // Shopify-generated links (Google Shopping feed, Shop app, email product
  // blocks) point at /products/<handle> and /collections/<handle>. The old
  // theme forwards those to this domain, so send them to the headless pages.
  async redirects() {
    return [
      // Shopify-hosted transactional paths (order status, checkout, gift cards,
      // classic account auth). Old emails may link these on mullybox.com, which
      // will 308 here once its DNS moves to Vercel. Send them to the Shopify
      // checkout domain. Temporary on purpose: transactional, not SEO.
      { source: "/:shopId(\\d+)/orders/:path*", destination: "https://checkout.mymully.com/:shopId/orders/:path*", permanent: false },
      { source: "/:shopId(\\d+)/checkouts/:path*", destination: "https://checkout.mymully.com/:shopId/checkouts/:path*", permanent: false },
      { source: "/checkouts/:path*", destination: "https://checkout.mymully.com/checkouts/:path*", permanent: false },
      { source: "/orders/:path*", destination: "https://checkout.mymully.com/orders/:path*", permanent: false },
      { source: "/gift_cards/:path*", destination: "https://checkout.mymully.com/gift_cards/:path*", permanent: false },
      { source: "/account/:sub(login|register|logout|orders|activate|reset|addresses|invalid_token)/:path*", destination: "https://checkout.mymully.com/account/:sub/:path*", permanent: false },
      { source: "/tools/recurring/:path*", destination: "https://checkout.mymully.com/tools/recurring/:path*", permanent: false },
      // s03: old Shopify Markets locale paths (/en-gb/..., /en-au/...) drop the locale.
      { source: "/:locale(en-[a-z]{2})", destination: "/", permanent: true },
      { source: "/:locale(en-[a-z]{2})/products/:handle", destination: "/shop/:handle", permanent: true },
      { source: "/:locale(en-[a-z]{2})/:path*", destination: "/:path*", permanent: true },
      // s01 + s02: exact legacy URLs, above the generic /collections rule.
      ...legacyRedirects.map((r) => ({ ...r, permanent: true })),
      // 2026 gift guide: old tag-based tier slugs to readable ones (src/lib/giftGuide.ts).
      { source: "/shop/gifts/under100", destination: "/shop/gifts/under-100", permanent: true },
      { source: "/shop/gifts/hundredToThree", destination: "/shop/gifts/100-to-150", permanent: true },
      { source: "/shop/gifts/threeHundredPlus", destination: "/shop/gifts/150-to-250", permanent: true },
      // Early slugs shared with other teams.
      { source: "/shop/gifts/luxury", destination: "/shop/gifts/150-to-250", permanent: true },
      { source: "/shop/gifts/100-to-200", destination: "/shop/gifts/150-to-250", permanent: true },
      // Stocking stuffers live in Under $100 until a dedicated page has the stock (PR #367 on hold).
      // Without this the short URL falls through to the product route and bounces to /shop.
      { source: "/shop/stocking-stuffers", destination: "/shop/gifts/under-100", permanent: true },
      // The recurring gift page duplicated (and contradicted) prepaid Gift a
      // Season. 301 since 2026-12-04 (stale pages audit); page code kept.
      { source: "/lp/gift", destination: "/lp/gift-season", statusCode: 301 },
      // Seeded forum (fake members, brands we do not carry). 301 since
      // 2026-12-08 per CMO; page code and seed files kept.
      { source: "/community", destination: "/subscription", statusCode: 301 },
      { source: "/community/:path*", destination: "/subscription", statusCode: 301 },
      // Swing Box pre-sale shut off 2026-11-19 (operating-plan cut). Temporary so it can be reopened; page code kept.
      { source: "/swingbox", destination: "/shop", permanent: false },
      { source: "/blogs/news", destination: "/blog", permanent: true },
      { source: "/blogs/news/tagged/:tag*", destination: "/blog", permanent: true },
      { source: "/products/:handle", destination: "/shop/:handle", permanent: true },
      { source: "/collections/all", destination: "/shop", permanent: true },
      { source: "/collections/:handle/products/:product", destination: "/shop/:product", permanent: true },
      { source: "/collections/:handle", destination: "/shop/collection/:handle", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        // Keep the document fresh while the static game is iterated in preview.
        source: "/lp/stylegame/index.html",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=60",
          },
        ],
      },
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        // Shopify CDN — product images, collection images, file uploads
        protocol: "https",
        hostname: "cdn.shopify.com",
        pathname: "/**",
      },
      {
        // Store-specific CDN subdomain (e.g. cdn.shopify.com mirrors via store domain)
        protocol: "https",
        hostname: "*.myshopify.com",
        pathname: "/**",
      },
      {
        // Amazon product-image CDN — used by the Mully 100 (affiliate feed).
        protocol: "https",
        hostname: "m.media-amazon.com",
        pathname: "/images/**",
      },
      {
        // Amazon legacy image host, occasionally returned by product APIs.
        protocol: "https",
        hostname: "images-na.ssl-images-amazon.com",
        pathname: "/images/**",
      },
      // ─── Destination hero photography hosts ────────────────────
      {
        protocol: "https",
        hostname: "evanschillerphotography.com",
        pathname: "/cdn/shop/**",
      },
      {
        protocol: "https",
        hostname: "kiawahresort.com",
        pathname: "/wp-content/**",
      },
      {
        protocol: "https",
        hostname: "cdn-ilbbpdb.nitrocdn.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "www.haversham.com",
        pathname: "/wp-content/**",
      },
      {
        // Unsplash — editorial interstitial cards on /shop collection pages.
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "source.unsplash.com",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
