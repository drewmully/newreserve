import { randomUUID } from "crypto";
import { NextRequest, NextResponse, after } from "next/server";
import { getClientIp } from "@/app/api/_lib/clientIp";
import { dispatchAnalyticsEvent } from "@/app/api/_lib/analytics";
import { recordAISalesSignal } from "@/app/api/_lib/aiSalesAgents";
import {
  aggregateKpiDaily,
  aggregateSegmentActivity,
  persistAnalyticsEvent,
} from "@/app/api/_lib/kpiReporting";
import { adminAuth, adminDb } from "@/lib/firebase-admin";
import { checkRateLimit } from "@/lib/rateLimit";
import { captureJourney } from "@/lib/analytics/journeyRuntime";
import { isLifecycleEnabled } from "@/lib/klaviyo/lifecycleConfig";
import { resolveKlaviyoIdentity } from "@/lib/klaviyo/identity";
import { KLAVIYO_ONLY_EVENTS, mapSiteEvent, sendSiteEventToKlaviyo } from "@/lib/klaviyo/siteEvents";

const VALID_EVENTS = new Set([
  "page_view",
  "add_to_cart",
  "initiate_checkout",
  "checkout_clicked",
  "purchase",
  "login",
  "wallet_viewed",
  "subscription_state",
  "registry_applied",
  // Google Ads funnel events (PR #22) — must be in this allowlist
  // so dispatchAnalyticsEvent → fireGoogleAds can pick them up.
  "email_submitted",
  "account_created",
  "view_item",
  "choose_plan_view",
  "plan_selected",
  // Landing page A/B tests for Google Ads (PR for /lp/* pages)
  "lp_subscription_view",
  "lp_subscription_checkout_clicked",
  "lp_gift_view",
  "lp_gift_checkout_clicked",
  "gift_redemption_started",
  "gift_redemption_completed",
  // Mully Reserve acquisition funnel (quiz → reveal → checkout)
  "quiz_view",
  "quiz_started",
  "quiz_step_completed",
  "quiz_email_captured",
  "quiz_completed",
  "quiz_abandoned",
  "reveal_viewed",
  "reveal_cta_clicked",
  "reserve_added_to_cart",
  "newsletter_signup",
  // Spring Reserve pre-season section (home and /subscription).
  "spring_preseason_view",
  "spring_preseason_cta_click",
  "first_order_shipping_revealed",
  // Pro Shop funnel — for the dashboard shop tab + /shop/* public pages
  "proshop_view",
  "proshop_product_viewed",
  "proshop_brand_filter_changed",
  "proshop_quick_add_clicked",
  // Post-Loop-checkout hand-off CTA — measures whether new members
  // actually take the bridge from /home (or the first-box drawer) into
  // the Pro Shop. Critical for activation.
  "post_checkout_proshop_cta_clicked",
  "proshop_welcome_banner_dismissed",
  "proshop_recovery_email_clicked",
  "proshop_weekly_digest_clicked",
  "proshop_abandon_nudge_clicked",
  // Editorial LP variant (mymully.com/lp/editorial) A/B against subscription LP.
  "lp_editorial_view",
  "lp_editorial_checkout_clicked",
  // Holiday gift guide (/shop/gifts and tier pages).
  "gift_guide_view",
  "gift_guide_tier_click",
  "gift_guide_product_click",
  "gift_a_season_click",
  // Gift a Season LP funnel (#352). Without these the route returned 400 and
  // every gift_season_* event was dropped.
  "gift_season_view",
  "gift_season_hero_cta_clicked",
  "gift_season_length_selected",
  "gift_season_form_started",
  "gift_season_form_error",
  "gift_season_ship_mode_selected",
  "gift_season_notify_toggled",
  "gift_season_notify_promo_click",
  "gift_season_post_holiday_cta_clicked",
  "gift_season_summary_change_clicked",
  "gift_season_checkout_clicked",
  "gift_season_checkout_error",
  "gift_season_confirmation_viewed",
  "gift_season_continue_view",
  "gift_season_continue_clicked",
  // Homepage hero test (home_hero_dual): every hero CTA, both arms.
  // Properties: cta, href, variant (control|dual), resolved.
  "hero_cta_click",
  // Consult LP (mymully.com/lp/consult) — phone-first variant of subscription LP.
  // lp_consult_view fires on page mount; lp_consult_modal_view fires when the
  // overlay opens; lp_consult_submit fires once the phone step succeeds (this
  // is the Meta `Lead` moment, dedup’d via event_id with the client fbq mirror).
  "lp_consult_view",
  "lp_consult_modal_view",
  "lp_consult_submit",
  // Discover LP (mymully.com/lp/discover) — three-tier acquisition page.
  // lp_discover_view fires on mount; lp_discover_tier_selected fires when a
  // visitor clicks any tier's CTA (property: tier=discovery|signature|reserve);
  // lp_discover_timeline_interacted fires when a member expands a
  // "how it works" timeline node (property: node).
  "lp_discover_view",
  "lp_discover_tier_selected",
  "lp_discover_timeline_interacted",
  "lp_discover_sticky_cta_tapped",
  // Paid-media SMS bridge (mymully.com/text-mully). Fires once on page mount
  // with property `src=x|meta|google|email`, which is the paid channel that
  // brought the visitor here. Used to build the paid-attribution funnel:
  // lp_text_mully_view -> attribution.inbound.<source> (Supabase event).
  "lp_text_mully_view",
  // Fires when the visitor actually TAPS the "Text Martine" CTA on
  // /text-mully. This is the true intent signal (they're leaving the LP for
  // the SMS app), and is what each paid channel should optimize toward:
  //   Meta: mapped to `Lead` standard event via CAPI, deduped with the
  //         client-side fbq('track', 'Lead', ..., {eventID}) using
  //         properties.event_id
  //   X:    fires a twq('event', 'tw-od2vz-sms_click') from the LP
  //   GA4:  fires gtag('event', 'sms_click', ...) from the LP; imported
  //         into Google Ads as a conversion action of category `Contact`
  "sms_click",
  // Take a Shot signup game (shop popup replacement, behind
  // NEXT_PUBLIC_TAKE_A_SHOT_ENABLED). No ad-platform mappings; no PII in props.
  "take_a_shot_open",
  "take_a_shot_start",
  "take_a_shot_email",
  "take_a_shot_phone",
  "take_a_shot_shot",
  "take_a_shot_claim",
  // Mully 100 affiliate grid card tap. Was dropped with a 400 because it was
  // never added here; trackEvent swallows the error, so nothing surfaced.
  "mully100_card_click",
  // Subscription-forward homepage (#493). Missed in that PR, so these were
  // dropped with a 400 from 12/11 to 12/14.
  "home_view",
  "home_cta_click",
  "home_direct_join_clicked",
  // Same silent miss: Mullybox 2.0 link clicks (#491, 12/8) and the Gift a
  // Season tier step (#423, 11/30).
  "mullybox_promo_click",
  "gift_season_tier_selected",
  // Cart BOGO15 nudge (control arm of pdp_complete_look). Same silent miss.
  "bogo_nudge_viewed",
  "bogo_pick_opened",
  "bogo_pick_added",
  // pdp_complete_look A/B test (vest PDPs + slide cart). Every event carries
  // $feature/pdp_complete_look.
  "complete_look_view",
  "complete_look_add",
  "cart_bogo_line_view",
  "cart_bogo_suggestion_add",
  // PDP gallery: first swipe of the mobile gallery (once per PDP view) and
  // lightbox opens. PostHog/GA only; deliberately not mapped to Meta.
  "pdp_gallery_swipe",
  "pdp_image_zoom",
  "take_a_shot_email_submitted",
  "take_a_shot_phone_submitted",
  "take_a_shot_phone_ask",
  "take_a_shot_keep",
  "swing_attempt_gated",
  "take_a_shot_locked",
  "popup_eligible",
  "popup_suppressed",
  "popup_view",
  "popup_close",
  "popup_launcher_dismissed",
]);

/**
 * Bot user-agent regex. Any request whose User-Agent matches this pattern
 * short-circuits at the analytics endpoint — the event is dropped before it
 * reaches PostHog / GA4 / Meta.
 *
 * Sources (all observed in prod PostHog data 2026-07-11..07-18):
 *   - meta-externalads/1.1  (Meta ad-network link crawler, 396 uids in 7d)
 *   - Bytespider              (ByteDance / TikTok)
 *   - Storebot-Google, AdsBot-Google, Googlebot, DuckDuckBot, bingbot,
 *     Baiduspider              (search engine + ad indexers)
 *   - HeadlessChrome, PhantomJS, Puppeteer, Playwright  (automation)
 *   - Generic "bot", "crawl", "spider", "http"-agents (curl, wget, node-fetch,
 *     Python-urllib, PostmanRuntime, Go-http-client)
 *
 * Kept in one place so both the API route AND the client-side AnalyticsTracker
 * can import a single source of truth if needed. Case-insensitive.
 */
const BOT_UA_PATTERN =
  /bot|crawl|spider|meta-externalads|Bytespider|Storebot|AdsBot|Googlebot|DuckDuckBot|bingbot|Baiduspider|HeadlessChrome|PhantomJS|Puppeteer|Playwright|python-urllib|node-fetch|Go-http-client|PostmanRuntime|curl\/|wget\//i;

function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua) return false;
  return BOT_UA_PATTERN.test(ua);
}

function getBearerToken(request: NextRequest): string | null {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice(7).trim() || null;
}

function sanitizeSegments(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((segment): segment is string => typeof segment === "string")
    .map((segment) => segment.trim())
    .filter(Boolean)
    .slice(0, 10);
}

function sanitizeString(value: unknown, maxLength = 500): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim();
  if (!normalized) return undefined;
  return normalized.slice(0, maxLength);
}

function sanitizeEmail(value: unknown): string | undefined {
  const normalized = sanitizeString(value, 320)?.toLowerCase();
  if (!normalized) return undefined;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)
    ? normalized
    : undefined;
}

function sanitizePhone(value: unknown): string | undefined {
  const normalized = sanitizeString(value, 40);
  if (!normalized) return undefined;
  const digits = normalized.replace(/[^\d+]/g, "");
  return digits.length >= 7 ? digits : undefined;
}

function sanitizePageUrl(value: unknown): string | undefined {
  const normalized = sanitizeString(value, 2000);
  if (!normalized) return undefined;

  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

function sanitizeProperties(
  value: unknown
): Record<string, string | number | boolean | null> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const sanitized: Record<string, string | number | boolean | null> = {};
  for (const [key, raw] of Object.entries(value)) {
    const normalizedKey = key.trim().slice(0, 64);
    if (!normalizedKey) continue;

    if (typeof raw === "string") {
      sanitized[normalizedKey] = raw.slice(0, 1000);
      continue;
    }

    if (typeof raw === "number" || typeof raw === "boolean" || raw === null) {
      sanitized[normalizedKey] = raw;
    }
  }

  return sanitized;
}

async function resolveVerifiedUser(
  request: NextRequest,
  claimedUid?: string
): Promise<{ uid?: string; verifiedEmail?: string }> {
  const token = getBearerToken(request);
  if (!token) {
    if (claimedUid) {
      throw new Error("AUTH_REQUIRED_FOR_USER_ID");
    }
    return {};
  }

  let decodedUid: string;
  let verifiedEmail: string | undefined;
  try {
    const decoded = await adminAuth.verifyIdToken(token, true);
    decodedUid = decoded.uid;
    // Only a verified email may identify a member to Klaviyo.
    verifiedEmail = decoded.email_verified === true && typeof decoded.email === "string" ? decoded.email : undefined;
  } catch {
    throw new Error("INVALID_AUTH_TOKEN");
  }

  if (claimedUid && claimedUid !== decodedUid) {
    throw new Error("USER_ID_MISMATCH");
  }

  return { uid: claimedUid ?? decodedUid, verifiedEmail };
}

/** Arrays are dropped by sanitizeProperties; keep the two the Klaviyo mapping needs. */
function klaviyoFields(
  properties: Record<string, string | number | boolean | null>,
  raw: unknown,
): Record<string, unknown> {
  const bag = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const list = (v: unknown) => (Array.isArray(v) ? v.slice(0, 20) : undefined);
  return { ...properties, products: list(bag.products), cart_item_names: list(bag.cart_item_names) };
}

async function resolveServerSegments(uid?: string): Promise<string[]> {
  if (!uid) return [];

  try {
    const userSnap = await adminDb.collection("users").doc(uid).get();
    if (!userSnap.exists) return [];
    return sanitizeSegments(userSnap.data()?.segments);
  } catch {
    return [];
  }
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const eventName = sanitizeString(body.event_name, 100);
  // These events are NOT authorized for legacy/ad-platform dispatch.
  // Accept them only in the separately enabled Klaviyo lifecycle lane.
  const klaviyoOnly = KLAVIYO_ONLY_EVENTS.has(eventName ?? "")
    && isLifecycleEnabled("site_events");
  if (!eventName || (!VALID_EVENTS.has(eventName) && !klaviyoOnly)) {
    return NextResponse.json(
      {
        error: `Invalid or missing event_name. Valid values: ${[...VALID_EVENTS].join(", ")}`,
      },
      { status: 400 }
    );
  }

  // Bot filter: drop before any downstream side-effect. We return 200 (not
  // 4xx) so bots don't retry / probe the failure mode, and we don't hit our
  // real error metrics from crawler noise. Also skip if the client itself
  // flagged the request as bot traffic in properties.is_bot.
  const userAgent = request.headers.get("user-agent");
  const clientFlaggedBot =
    typeof (body.properties as { is_bot?: unknown } | undefined)?.is_bot ===
      "boolean" && (body.properties as { is_bot?: boolean }).is_bot === true;
  if (isBotUserAgent(userAgent) || clientFlaggedBot) {
    return NextResponse.json({ ok: true, dropped: "bot" });
  }

  const claimedUid = sanitizeString(body.user_id, 128);
  let uid: string | undefined;
  let verifiedEmail: string | undefined;
  try {
    ({ uid, verifiedEmail } = await resolveVerifiedUser(request, claimedUid));
  } catch (error) {
    if (!(error instanceof Error)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (error.message === "AUTH_REQUIRED_FOR_USER_ID") {
      return NextResponse.json(
        { error: "Authenticated events require a valid bearer token." },
        { status: 401 }
      );
    }

    if (error.message === "USER_ID_MISMATCH") {
      return NextResponse.json(
        { error: "Authenticated user does not match user_id." },
        { status: 403 }
      );
    }

    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ip = getClientIp(request.headers);
  const rateLimitKey =
    uid ?? ip ?? sanitizeString(body.anonymous_id, 128) ?? "anonymous";
  const rateLimit = checkRateLimit("analytics_track", rateLimitKey, {
    maxHits: 120,
    windowMs: 60 * 1000,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many analytics events. Please try again later." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }

  const properties = sanitizeProperties(body.properties);
  const eventId = randomUUID();

  if (klaviyoOnly) {
    // Keep the new lane out of captureJourney, legacy analytics and AI sales.
    // Respect explicit privacy signals before resolving a marketing identity.
    if (request.headers.get("sec-gpc") !== "1" && request.headers.get("dnt") !== "1") {
      const mapped = mapSiteEvent(eventName, klaviyoFields(properties, body.properties));
      const identity = resolveKlaviyoIdentity({
        verifiedEmail,
        cookieHeader: request.headers.get("cookie"),
        exchangeId: body.klaviyo_kx,
      });
      if (mapped && identity) {
        after(() => sendSiteEventToKlaviyo(identity, mapped).then(() => undefined));
      }
    }
    return NextResponse.json({ ok: true, event_id: eventId });
  }

  const segments = uid
    ? await resolveServerSegments(uid)
    : sanitizeSegments(body.segments);
  const event = {
    event_name: eventName,
    user_id: uid,
    anonymous_id: sanitizeString(body.anonymous_id, 128),
    email: sanitizeEmail(body.email),
    phone: sanitizePhone(body.phone),
    ip,
    user_agent: sanitizeString(request.headers.get("user-agent"), 500),
    page_url: sanitizePageUrl(body.page_url),
    segments,
    properties,
    timestamp: Math.floor(Date.now() / 1000),
  };

  await Promise.allSettled([
    captureJourney(request, eventName, properties.event_id, uid, undefined, {
      source: properties.source, plan: properties.plan, method: properties.method,
    }),
    dispatchAnalyticsEvent(event),
    persistAnalyticsEvent(eventId, { ...event, uid }),
    aggregateKpiDaily({ ...event, uid }),
    aggregateSegmentActivity({ ...event, uid }),
    recordAISalesSignal(eventId, {
      user_id: uid ?? "anonymous",
      event_name: eventName,
      properties,
    }),
  ]);

  // Klaviyo lifecycle mirror: known visitors only, after the response.
  if (isLifecycleEnabled("site_events")) {
    const mapped = mapSiteEvent(eventName, klaviyoFields(properties, body.properties));
    if (mapped) {
      const identity = resolveKlaviyoIdentity({
        verifiedEmail,
        cookieHeader: request.headers.get("cookie"),
        exchangeId: body.klaviyo_kx,
      });
      if (identity) after(() => sendSiteEventToKlaviyo(identity, mapped).then(() => undefined));
    }
  }

  return NextResponse.json({ ok: true, event_id: eventId });
}
