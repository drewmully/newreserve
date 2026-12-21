/**
 * Gift a Season recipient onboarding sender (E1 welcome, E2 fit check), run
 * by the hourly /api/gifts/scheduled-send cron. Server-only. Schedule rules
 * live in giftOnboarding.ts.
 *
 * Off unless GIFT_SEASON_ONBOARDING_EMAILS_ENABLED === "true": with the flag
 * off this reads nothing, asks Shopify nothing, writes nothing and sends
 * nothing.
 *
 * Idempotency matches the gift note: the *_sent_at stamp is written only
 * after a successful send, Resend gets a stable per-gift idempotency key,
 * and the gate dedupe key is per attempt so a failed attempt can retry (up
 * to GIFT_ONBOARDING_MAX_ATTEMPTS).
 */

import { sendPlainText } from "@/lib/email/resend";
import { getSeasonGiftsInFlight, patchGiftOrder, type GiftOrderDoc } from "@/lib/gifts/giftOrder";
import {
  ONBOARDING_FROM_ADDRESS,
  ONBOARDING_FROM_NAME,
  buildFitCheckEmail,
  buildRecipientWelcomeEmail,
} from "@/lib/email/templates/giftSeasonEmails";
import { captureGiftSeasonEvent, getOrderDeliveredAt, giftEventProps } from "@/lib/gifts/giftSeasonServer";
import { seasonProgress } from "@/lib/gifts/giftSeason";
import { isGiftSizesIncomplete } from "@/lib/gifts/giftSizing";
import {
  GIFT_ONBOARDING_MAX_ATTEMPTS,
  fitCheckEmailDue,
  giftOnboardingEmailsEnabled,
  needsDeliveryLookup,
  welcomeEmailDue,
} from "@/lib/gifts/giftOnboarding";

type Loaded = Array<{ id: string; data: GiftOrderDoc }>;

export interface OnboardingDeps {
  load?: () => Promise<Loaded>;
  deliveredAt?: (shopifyOrderId: string) => Promise<number | null>;
  env?: Record<string, string | undefined>;
}

export interface OnboardingRunResult {
  enabled: boolean;
  checked: number;
  welcome: { sent: number; failed: number };
  fit_check: { sent: number; failed: number };
  results: Array<{ id: string; email: "welcome" | "fit_check"; ok: boolean; error?: string }>;
}

function sizesUrl(origin: string, data: GiftOrderDoc, campaign: string): string | null {
  if ((data.seasons_total ?? 0) <= 1 || !data.sizing_token) return null;
  return `${origin}/gift-address/${data.sizing_token}?utm_source=gift_season&utm_medium=email&utm_campaign=${campaign}`;
}

type Kind = "welcome" | "fit_check";

const FIELDS = {
  welcome: {
    sentAt: "recipient_welcome_sent_at",
    attempts: "recipient_welcome_attempts",
    lastError: "recipient_welcome_last_error",
    key: "gift-season-recipient-welcome",
    category: "gift_season_recipient_welcome",
    sentEvent: "gift_season_recipient_welcome_sent",
    failedEvent: "gift_season_recipient_welcome_failed",
  },
  fit_check: {
    sentAt: "recipient_fit_check_sent_at",
    attempts: "recipient_fit_check_attempts",
    lastError: "recipient_fit_check_last_error",
    key: "gift-season-fit-check",
    category: "gift_season_fit_check",
    sentEvent: "gift_season_fit_check_sent",
    failedEvent: "gift_season_fit_check_failed",
  },
} as const;

async function sendOne(
  kind: Kind,
  id: string,
  data: GiftOrderDoc,
  mail: { subject: string; text: string; html: string },
  extraProps: Record<string, unknown>
): Promise<{ ok: boolean; error?: string; patch: Partial<GiftOrderDoc> }> {
  const f = FIELDS[kind];
  const attempt = ((data[f.attempts] as number | undefined) ?? 0) + 1;
  try {
    const messageId = await sendPlainText({
      to: data.recipient_email,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      fromName: ONBOARDING_FROM_NAME,
      fromAddress: ONBOARDING_FROM_ADDRESS,
      idempotencyKey: `${f.key}:${id}`,
      dedupeKey: `${f.key}:${id}:a${attempt}`,
      sendClass: "transactional",
      category: f.category,
      tags: [
        { name: "category", value: f.category },
        { name: "gift_order_id", value: id },
      ],
    });
    // null = the email gate skipped it (suppressed or duplicate claim). Not
    // a send, so no stamp; count the attempt.
    if (!messageId) throw new Error("send skipped by email gate (suppressed or duplicate claim)");
    const patch = { [f.sentAt]: Date.now(), [f.lastError]: null } as Partial<GiftOrderDoc>;
    await patchGiftOrder(id, patch);
    await captureGiftSeasonEvent(f.sentEvent, data.purchaser_email || `gift-${id}`, {
      ...giftEventProps(id, data),
      ship_mode: data.ship_mode ?? "to_recipient",
      ...extraProps,
    });
    return { ok: true, patch };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[gifts/scheduled-send] ${kind} failed for`, id, msg);
    const patch = { [f.attempts]: attempt, [f.lastError]: msg.slice(0, 500) } as Partial<GiftOrderDoc>;
    await patchGiftOrder(id, patch).catch(() => {});
    await captureGiftSeasonEvent(f.failedEvent, data.purchaser_email || `gift-${id}`, {
      gift_order_id: id,
      attempt,
      final: attempt >= GIFT_ONBOARDING_MAX_ATTEMPTS,
      error: msg.slice(0, 200),
    });
    return { ok: false, error: msg, patch };
  }
}

/** E1 and E2 for every due season gift. One run = at most one of each per gift. */
export async function sendDueOnboardingEmails(
  nowMs: number,
  origin: string,
  deps: OnboardingDeps = {}
): Promise<OnboardingRunResult> {
  const out: OnboardingRunResult = {
    enabled: giftOnboardingEmailsEnabled(deps.env ?? process.env),
    checked: 0,
    welcome: { sent: 0, failed: 0 },
    fit_check: { sent: 0, failed: 0 },
    results: [],
  };
  if (!out.enabled) return out;

  let gifts: Loaded = [];
  try {
    gifts = await (deps.load ?? getSeasonGiftsInFlight)();
  } catch (err) {
    console.error("[gifts/scheduled-send] onboarding query failed", err);
    return out;
  }
  out.checked = gifts.length;
  const lookup = deps.deliveredAt ?? getOrderDeliveredAt;

  for (const { id, data: initial } of gifts) {
    let data = initial;

    // Best delivered signal: Shopify Fulfillment.deliveredAt on box 1.
    if (needsDeliveryLookup(data, nowMs)) {
      const box1 = (data.box_orders ?? []).find((b) => b.box_number === 1)!;
      try {
        const at = await lookup(box1.shopify_order_id);
        if (at) {
          await patchGiftOrder(id, { first_box_delivered_at: at });
          data = { ...data, first_box_delivered_at: at };
        }
      } catch (err) {
        // Fall back to the ship-date estimate this run.
        console.error("[gifts/scheduled-send] delivery lookup failed", id, err instanceof Error ? err.message : err);
      }
    }

    const seasonsTotal = seasonProgress(data).seasonsTotal;
    if (seasonsTotal < 1) continue;

    const welcome = welcomeEmailDue(data, nowMs);
    if (welcome.due) {
      const mail = buildRecipientWelcomeEmail({
        recipientFirstName: data.recipient_first_name,
        purchaserFirstName: data.purchaser_first_name,
        giftMessage: data.gift_message,
        seasonsTotal,
        seasonNumber: 1,
        seasonStatusLine: welcome.delivery.basis === "delivered" ? "delivered" : "on its way",
        sizesOnFile: !isGiftSizesIncomplete(data.sizing),
        sizesUrl: sizesUrl(origin, data, "recipient_welcome"),
      });
      const r = await sendOne("welcome", id, data, mail, {
        delivery_basis: welcome.delivery.basis,
        gift_deliver_on: data.gift_deliver_on ?? null,
      });
      data = { ...data, ...r.patch };
      out.welcome[r.ok ? "sent" : "failed"]++;
      out.results.push({ id, email: "welcome", ok: r.ok, ...(r.error ? { error: r.error } : {}) });
    }

    const fit = fitCheckEmailDue(data, nowMs);
    if (fit.due) {
      const mail = buildFitCheckEmail({
        recipientFirstName: data.recipient_first_name,
        purchaserFirstName: data.purchaser_first_name,
        seasonsTotal,
        sizesUrl: sizesUrl(origin, data, "fit_check"),
      });
      const r = await sendOne("fit_check", id, data, mail, { delivery_basis: fit.delivery.basis });
      data = { ...data, ...r.patch };
      out.fit_check[r.ok ? "sent" : "failed"]++;
      out.results.push({ id, email: "fit_check", ok: r.ok, ...(r.error ? { error: r.error } : {}) });
    }
  }
  return out;
}
