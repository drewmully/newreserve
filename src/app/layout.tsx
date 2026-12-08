import type { Metadata } from "next";
import { Suspense } from "react";
import Script from "next/script";
import { FlagValues } from "flags/react";
import { heroHeadline, heroCta } from "../flags";
import { Providers } from "./context/Providers";
import { TakeAShotGate } from "./shop/components/takeAShot/TakeAShotGate";
import { PostHogFlagSync } from "./components/PostHogFlagSync";
import { AnalyticsTracker } from "./components/AnalyticsTracker";
import { SourceSessionNavigation } from "./components/SourceSessionNavigation";
import { serializeJsonLd } from "@/lib/safeJsonLd";
import { ORGANIZATION_JSON_LD, WEBSITE_JSON_LD } from "@/lib/brandJsonLd";
import "./globals.css";

/**
 * Renders the Meta Pixel (fbevents.js) only when NEXT_PUBLIC_META_PIXEL_ID
 * is configured. The pixel is what creates the _fbp first-party cookie that
 * Meta CAPI's server-side events (fired from /api/_lib/analytics.ts) use as
 * a high-quality browser-identity match key. Without it, Meta event match
 * quality is ~30% (hashed email/IP only) vs ~80% with fbp+fbc.
 *
 * It also fires a client-side PageView on every page load, which builds
 * the same retargeting audiences that CAPI alone cannot populate.
 *
 * Dedup: the first PageView carries the same eventID as the server-side
 * CAPI PageView (shared via window.__mullyPageViewEventId with
 * first page_view trackEvent in src/lib/tracking.ts). disablePushState stops
 * fbevents from auto-firing an id-less PageView on client-side route
 * changes; AnalyticsTracker's page_view mirror fires those instead, each
 * with its own eventID (allowDuplicatePageViews lets fbevents accept them;
 * tracking.ts keeps it to one PageView per URL). Before this, browser PageViews had no eventID and
 * never deduped against CAPI.
 */
function MetaPixel() {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  if (!pixelId) return null;

  return (
    <Script
      id="meta-pixel"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{
        __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq.disablePushState=true;fbq.allowDuplicatePageViews=true;fbq('init','${pixelId}');var w=window,k='__mullyPageViewEventId',id=w[k];if(!id){try{id='evt-'+crypto.randomUUID()}catch(e){id='evt-'+Date.now()+'-'+Math.random().toString(36).slice(2)}w[k]=id}fbq('track','PageView',{},{eventID:id});`,
      }}
    />
  );
}

/**
 * Renders the OpenAI Ads pixel (oaiq.min.js) only when NEXT_PUBLIC_OPENAI_PIXEL_ID
 * is configured. Fires a client-side page_viewed on every load, which — paired
 * with the server-side Conversions API dispatch in /api/_lib/analytics.ts —
 * gives OpenAI's ChatGPT-Ads optimizer a full-funnel signal (dedup'd via
 * eventOptions.event_id, same pattern as Meta CAPI).
 *
 * Debug mode is enabled in non-production so [oaiq] validation warnings
 * surface in the browser console during a smoke test.
 */
function OpenAIPixel() {
  const pixelId = process.env.NEXT_PUBLIC_OPENAI_PIXEL_ID;
  if (!pixelId) return null;

  const debug = process.env.NODE_ENV !== "production";

  return (
    <Script
      id="openai-pixel"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{
        __html: `!function(w,d,s,u){if(w.oaiq)return;var q=function(){q.q.push(arguments)};q.q=[];w.oaiq=q;var j=d.createElement(s);j.async=1;j.src=u;var f=d.getElementsByTagName(s)[0];f.parentNode.insertBefore(j,f)}(window,document,"script","https://bzrcdn.openai.com/sdk/oaiq.min.js");oaiq("init",{pixelId:"${pixelId}",debug:${debug}});oaiq("measure","page_viewed",{type:"contents"});`,
      }}
    />
  );
}

/**
 * Renders the Google tag (gtag.js) only when at least one Google property
 * is configured. The same tag handles GA4 hits and Google Ads remarketing.
 */
function GoogleTag() {
  const ga4Id = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const adsId = process.env.NEXT_PUBLIC_GOOGLE_ADS_CONVERSION_ID;
  const primaryId = ga4Id ?? adsId;
  if (!primaryId) return null;

  const configCalls: string[] = [];
  if (ga4Id) configCalls.push(`gtag('config', '${ga4Id}');`);
  if (adsId) configCalls.push(`gtag('config', '${adsId}');`);

  return (
    <>
      <Script
        id="gtag-src"
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${primaryId}`}
      />
      <Script
        id="gtag-init"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
gtag('js', new Date());
${configCalls.join("\n")}`,
        }}
      />
    </>
  );
}

export const metadata: Metadata = {
  metadataBase: new URL("https://www.mymully.com"),
  title: "Mully | Golf Apparel and Gear, Selected by Mully",
  description:
    "Golf apparel and gear from Rhone, Quiet Golf, Duck Head, Olydoe and more, selected by Mully. Shop individual pieces, build an outfit, and return within 30 days.",
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    title: "Mully | Golf Apparel and Gear, Selected by Mully",
    description:
      "Golf apparel and gear from Rhone, Quiet Golf, Duck Head, Olydoe and more, selected by Mully. Shop individual pieces, build an outfit, and return within 30 days.",
    siteName: "Mully",
    type: "website",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const takeAShotEnabled = process.env.NEXT_PUBLIC_TAKE_A_SHOT_ENABLED === "true";
  // ?tas=1 can force the game on preview deployments and local dev only.
  const takeAShotOverride = process.env.NODE_ENV === "development" ||
    (Boolean(process.env.VERCEL_ENV) && process.env.VERCEL_ENV !== "production");
  return (
    <html lang="en">
      <head>
        {/* Pinterest domain claim (CMO Pinterest sprint, 2026-12-08). */}
        <meta name="p:domain_verify" content="7147c16273e105777954a58362360628" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=Playfair+Display:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        {/* Brand entity schema on every page (SEO s08, GEO refresh). */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(ORGANIZATION_JSON_LD) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(WEBSITE_JSON_LD) }} />
        {/* X / Twitter conversion tracking base pixel */}
        <Script
          id="x-pixel"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `!function(e,t,n,s,u,a){e.twq||(s=e.twq=function(){s.exe?s.exe.apply(s,arguments):s.queue.push(arguments);},s.version='1.1',s.queue=[],u=t.createElement(n),u.async=!0,u.src='https://static.ads-twitter.com/uwt.js',a=t.getElementsByTagName(n)[0],a.parentNode.insertBefore(u,a))}(window,document,'script');twq('config','od2vz');`,
          }}
        />
        {/*
          Google tag (gtag.js) — powers GA4 client-side hits and Google Ads
          remarketing audiences. Server-side GA4 / Google Ads pings still
          fire from /api/_lib/analytics.ts; this client tag is what builds
          audiences ("users who viewed /choose-plan but didn't convert") and
          captures gclid into the _gcl_aw cookie.

          Renders ONLY when NEXT_PUBLIC_GA_MEASUREMENT_ID or
          NEXT_PUBLIC_GOOGLE_ADS_CONVERSION_ID is set, so this stays a no-op
          until you flip the env vars on in Vercel.
        */}
        <GoogleTag />
        {/*
          Meta Pixel (fbevents.js) — sets the _fbp first-party cookie that
          server-side Meta CAPI events use as a match key. Also fires a
          client-side PageView that builds retargeting audiences ("users who
          viewed /lp/subscription but didn't convert") which CAPI alone
          cannot populate.

          Renders ONLY when NEXT_PUBLIC_META_PIXEL_ID is set, so this stays
          a no-op until you flip the env var on in Vercel.
        */}
        <MetaPixel />
        {/*
          OpenAI Ads pixel (oaiq) — sets the OpenAI first-party click-id
          cookie and fires a client-side page_viewed on every load. Server-side
          Conversions API pings still fire from /api/_lib/analytics.ts; this
          client pixel is what powers OpenAI/ChatGPT Ads retargeting audiences
          and gives the optimizer a browser-side signal deduped against CAPI
          via a shared event_id.

          Renders ONLY when NEXT_PUBLIC_OPENAI_PIXEL_ID is set, so this stays
          a no-op until you flip the env var on in Vercel.
        */}
        <OpenAIPixel />
        {/*
          Junip Reviews — loads on every page. The script is named
          `junip_shopify.js` for legacy reasons but supports custom
          (non-Shopify) storefronts via the store-key element below.
          See: https://help.junip.co/en/articles/4607115-custom-html-installation
        */}
        <Script
          id="junip-widgets"
          strategy="afterInteractive"
          src="https://widgets.juniphq.com/v1/junip_shopify.js"
        />
        <span
          className="junip-store-key"
          data-store-key="e53iArcVeJvmee1SUQTErjCM"
          aria-hidden="true"
          style={{ display: "none" }}
        />
        {/*
          Alhena AI (formerly Gleen) — customer support chat widget on
          every page. Config must run before the SDK loads because the
          SDK reads document.gleenConfig on init. Both use
          strategy="afterInteractive" so they load after hydration and
          don't block first paint.

          Replaced Intercom on 2026-09-17. If you need to change the
          company or region, update document.gleenConfig here and the
          change ships on the next deploy.
        */}
        <Script
          id="alhena-config"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `document.gleenConfig = { company: "mullygroup-inc-", apiBaseUrl: "https://app.alhena.ai" };`,
          }}
        />
        <Script
          id="alhena-sdk"
          strategy="afterInteractive"
          src="https://app.alhena.ai/sdk/gleenWidget.js"
        />
        <Providers>
          {children}
          {/* Signup popup: ShopSignupPopup on /shop, or Take a Shot on storefront pages when the flag is on. */}
          <TakeAShotGate enabled={takeAShotEnabled} allowOverride={takeAShotOverride} />
        </Providers>
        <AnalyticsTracker />
        <SourceSessionNavigation />
        <Suspense fallback={null}>
          <FlagValuesWithTracking />
        </Suspense>
      </body>
    </html>
  );
}

async function FlagValuesWithTracking() {
  const [headlineValue, ctaValue] = await Promise.all([
    heroHeadline(),
    heroCta(),
  ]);
  const flagMap = {
    "hero-headline": headlineValue,
    "hero-cta": ctaValue,
  };
  return (
    <>
      <FlagValues values={flagMap} />
      <PostHogFlagSync flags={flagMap} />
    </>
  );
}
