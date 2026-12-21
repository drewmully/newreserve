/**
 * Gift a Season plain-text emails (no reveal model). Copy rules: no em
 * dashes or double dashes, say "Reserve" never "box", keep it short.
 *
 *   - Gifter confirmation (orders-paid)
 *   - Address request to the recipient (ship-to-me, 14 days after season 1 ships)
 *   - Address request to the purchaser (no recipient email, or 7-day fallback)
 *   - Purchaser reminder 14 days before season 2 when the address is missing
 *   - Season notice before each season 2..N with the update link
 *
 * Every send is gated in the caller behind an env flag that defaults off.
 */

import type { GiftShipMode } from "@/lib/gifts/giftSeason";
import { GIFT_SEASON_SHIP_WINDOW } from "@/lib/gifts/giftSeasonConfig";
import { formatMissingSizesList } from "@/lib/gifts/giftSizing";

/** Sign-off for every gift email (Drew's standing rule). */
export const GIFT_SIGN_OFF = "Drew / CEO, Mully";
const SIGN_OFF = GIFT_SIGN_OFF;

function seasonsPhrase(n: number): string {
  return n === 1 ? "a season" : `${n} seasons`;
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "March 2027" for a YYYY-MM-DD or ms timestamp (UTC). */
export function monthYear(d: string | number): string {
  const date = typeof d === "number" ? new Date(d) : new Date(`${d}T00:00:00Z`);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** "March 4" for a YYYY-MM-DD (UTC). */
export function monthDay(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

/** Season schedule lines estimated from the purchase date. */
export function seasonScheduleLines(seasons: number, fromMs: number): string[] {
  const lines = ["Season 1: ships now"];
  for (let k = 2; k <= seasons; k++) {
    const d = new Date(fromMs);
    d.setUTCMonth(d.getUTCMonth() + 3 * (k - 1));
    lines.push(`Season ${k}: around ${monthYear(d.getTime())}`);
  }
  return lines;
}

// ── Gifter confirmation ─────────────────────────────────────────────────────

export interface GifterConfirmationArgs {
  purchaserFirstName: string | null;
  recipientFirstName: string | null;
  seasonsTotal: number;
  shipMode: GiftShipMode;
  /** One-line shipping address of season 1, or "" if unknown. */
  shipToLine: string;
  hasRecipientEmail: boolean;
  purchasedAt: number;
  updateUrl: string;
  /** Optional printable card (ship-to-me). */
  giftCardUrl?: string | null;
  /** Optional sizes left blank (display labels, missingOptionalSizing). */
  missingSizes?: string[];
}

/** Gifter confirmation line asking for blank sizes; null when none. */
export function gifterMissingSizesLine(missing: string[] | null | undefined): string | null {
  if (!missing?.length) return null;
  return `A few of their sizes are blank (${formatMissingSizesList(missing)}). Reply with any you know and we'll pass them to the stylist.`;
}

export function buildGifterConfirmationSubject(): string {
  return "Your gift is on its way";
}

export function buildGifterConfirmationText(a: GifterConfirmationArgs): string {
  const name = a.purchaserFirstName?.trim() || "there";
  const recipient = a.recipientFirstName?.trim() || "They";
  const multi = a.seasonsTotal > 1;
  const shipTo =
    a.shipMode === "to_purchaser"
      ? a.shipToLine
        ? `Season 1 ships to you in ${GIFT_SEASON_SHIP_WINDOW}, so you can give it to them:`
        : `Season 1 ships to you in ${GIFT_SEASON_SHIP_WINDOW}, so you can give it to them.`
      : a.shipToLine
        ? `Season 1 ships in ${GIFT_SEASON_SHIP_WINDOW} to:`
        : `Season 1 ships in ${GIFT_SEASON_SHIP_WINDOW} to the address you entered at checkout.`;
  const out = [
    `Hi ${name},`,
    "",
    "Your gift is on its way.",
    "",
    `${recipient} gets ${seasonsPhrase(a.seasonsTotal)} of Mully Reserve, hand-picked by a Mully stylist.`,
    "",
    shipTo,
    ...(a.shipToLine ? [a.shipToLine] : []),
  ];
  if (multi) {
    out.push("", "Then one Reserve every 3 months:", ...seasonScheduleLines(a.seasonsTotal, a.purchasedAt));
    if (a.shipMode === "to_purchaser") {
      out.push(
        "",
        a.hasRecipientEmail
          ? "After they open it, we'll email them to collect their address for the next seasons."
          : "After they open it, we'll email you to collect their address for the next seasons."
      );
    } else {
      out.push("", "The next seasons ship to the same address.");
    }
    out.push("Sizes or address changed? Update them any time:", a.updateUrl);
  }
  // Under the order summary, both ship modes; omitted when nothing is blank.
  const blankLine = gifterMissingSizesLine(a.missingSizes);
  if (blankLine) out.push("", blankLine);
  if (a.giftCardUrl) {
    out.push("", "Want a card to hand over with it? Print one here:", a.giftCardUrl);
  }
  out.push("", "Paid once. It never renews.", "", "Questions? Just reply to this email.", "", SIGN_OFF);
  return out.join("\n");
}

// ── Address request / reminder ──────────────────────────────────────────────

export interface AddressEmailArgs {
  recipientFirstName: string | null;
  purchaserFirstName: string | null;
  seasonsTotal: number;
  /** Season 2 due date, YYYY-MM-DD. */
  nextDueOn: string | null;
  addressUrl: string;
}

export function buildAddressRequestRecipientSubject(): string {
  return "Where should your next Reserve ship?";
}

export function buildAddressRequestRecipientText(a: AddressEmailArgs): string {
  const recipient = a.recipientFirstName?.trim() || "there";
  const from = a.purchaserFirstName?.trim();
  const remaining = a.seasonsTotal - 1;
  return [
    `Hey ${recipient},`,
    "",
    from
      ? `Hope you're enjoying your first Mully Reserve from ${from}.`
      : "Hope you're enjoying your first Mully Reserve.",
    remaining === 1
      ? "One more season is on the way."
      : `${remaining} more seasons are on the way, one every 3 months.`,
    "",
    "Tell us where to send them and check your sizes. It takes a minute:",
    a.addressUrl,
    ...(a.nextDueOn ? ["", `Your next Reserve ships around ${monthDay(a.nextDueOn)}.`] : []),
    "",
    SIGN_OFF,
  ].join("\n");
}

export function buildAddressRequestPurchaserSubject(a: Pick<AddressEmailArgs, "recipientFirstName">): string {
  const r = a.recipientFirstName?.trim();
  return r ? `Where should ${r}'s next Reserve ship?` : "Where should the next Reserve ship?";
}

export function buildAddressRequestPurchaserText(a: AddressEmailArgs & { fallback: boolean }): string {
  const name = a.purchaserFirstName?.trim() || "there";
  const r = a.recipientFirstName?.trim();
  const theirs = r ? `${r}'s` : "their";
  return [
    `Hi ${name},`,
    "",
    a.fallback && r ? `We haven't heard back from ${r} yet.` : null,
    a.nextDueOn
      ? `${r ? `${r}'s` : "The"} next Reserve ships around ${monthDay(a.nextDueOn)}, and we need ${theirs} address to send it.`
      : `We need ${theirs} address to send the next Reserve.`,
    "",
    "Add it here, or forward this link to them:",
    a.addressUrl,
    "",
    SIGN_OFF,
  ]
    .filter((l): l is string => l !== null)
    .join("\n");
}

export function buildAddressReminderSubject(a: Pick<AddressEmailArgs, "recipientFirstName">): string {
  const r = a.recipientFirstName?.trim();
  return r ? `Address needed for ${r}'s next Reserve` : "Address needed for the next Reserve";
}

export function buildAddressReminderText(a: AddressEmailArgs): string {
  const name = a.purchaserFirstName?.trim() || "there";
  const r = a.recipientFirstName?.trim() || "them";
  return [
    `Hi ${name},`,
    "",
    a.nextDueOn
      ? `Season 2 ships around ${monthDay(a.nextDueOn)}, and we still need an address for ${r}.`
      : `We still need an address for ${r}.`,
    "We'll hold it until we have one. Add it here, or forward this link to them:",
    a.addressUrl,
    "",
    SIGN_OFF,
  ].join("\n");
}

// ── Season notice (before each season 2..N) ────────────────────────────────

export interface SeasonNoticeArgs {
  recipientFirstName: string | null;
  seasonNumber: number;
  seasonsTotal: number;
  dueOn: string;
  shipToLine: string;
  updateUrl: string;
  /** Optional sizes still blank (display labels), prompted for in the email. */
  missingSizes?: string[];
}

export function buildSeasonNoticeSubject(a: Pick<SeasonNoticeArgs, "seasonNumber">): string {
  return `Season ${a.seasonNumber} of your Mully Reserve ships soon`;
}

export function buildSeasonNoticeText(a: SeasonNoticeArgs): string {
  const recipient = a.recipientFirstName?.trim() || "there";
  return [
    `Hey ${recipient},`,
    "",
    `Season ${a.seasonNumber} of ${a.seasonsTotal} ships around ${monthDay(a.dueOn)}${a.shipToLine ? " to:" : "."}`,
    ...(a.shipToLine ? [a.shipToLine] : []),
    "",
    ...(a.missingSizes?.length
      ? [`A few sizes are still blank (${formatMissingSizesList(a.missingSizes)}). Add any you know, or update your address, here before it ships:`]
      : ["Moved or sizes changed? Update them here before it ships:"]),
    a.updateUrl,
    "",
    SIGN_OFF,
  ].join("\n");
}

// ── Recipient gift note (opt-in on the LP, sent on the picked date) ─────────

export interface RecipientNoticeArgs {
  recipientFirstName: string | null;
  purchaserFirstName: string | null;
  giftMessage: string | null;
  seasonsTotal: number;
  shipMode: GiftShipMode;
  /** /gift-address/[token] link, or null when there is nothing to update. */
  updateUrl: string | null;
}

/** Sender display name for the recipient gift note (address unchanged). */
export const RECIPIENT_NOTICE_FROM_NAME = "Drew, CEO @ Mully";

export function buildRecipientNoticeSubject(
  a: Pick<RecipientNoticeArgs, "purchaserFirstName"> & { seasonsTotal: number }
): string {
  const from = a.purchaserFirstName?.trim();
  if (!from) return "You have a gift from Mully";
  return `${from} gave you ${seasonsPhrase(a.seasonsTotal)} of Mully`;
}

/**
 * Plain, warm note to the recipient. Only true claims: who it is from, their
 * note, how many seasons of Mully Reserve, and where the first one goes. No
 * timelines, prices or offers.
 */
export function buildRecipientNoticeText(a: RecipientNoticeArgs): string {
  const name = a.recipientFirstName?.trim() || "there";
  const from = a.purchaserFirstName?.trim();
  const giver = from || "Someone";
  const note = a.giftMessage?.trim();
  const shipLine =
    a.shipMode === "to_purchaser"
      ? from
        ? `${from} will hand you the first one.`
        : "The person who gave it will hand you the first one."
      : "Your first Reserve ships to you.";
  const out = [
    `Hi ${name},`,
    "",
    `${giver} gave you ${seasonsPhrase(a.seasonsTotal)} of Mully Reserve.`,
    "A Mully stylist picks each season for you, based on your sizes.",
  ];
  if (note) {
    out.push("", from ? `A note from ${from}:` : "Their note:", "", note);
  }
  out.push("", shipLine);
  if (a.updateUrl) {
    out.push("", "Want to check your sizes or update your address for the next seasons? You can do that here:", a.updateUrl);
  }
  out.push("", "Size exchanges are free.");
  out.push("", "Questions? Just reply to this email.", "", SIGN_OFF);
  return out.join("\n");
}

// ── Recipient onboarding: E1 welcome and E2 fit check ──────────────────────
// Locked copy v3 (flows/Gift_Recipient_Onboarding_Copy.md). No em dashes,
// no exclamation points, no prices, no ship-speed claims, no codes, and
// "Reserve" or "season", never the other word, anywhere (alt text too).

/**
 * From display name for E1 and E2 (same sender on both). The address is the
 * default verified Resend sender, info@mymully.com (mullybox.com is not on
 * the Resend account); Reply-To stays info@mymully.com (Intercom).
 */
export const ONBOARDING_FROM_NAME = RECIPIENT_NOTICE_FROM_NAME;

export interface RenderedGiftEmail {
  subject: string;
  preview: string;
  text: string;
  html: string;
}

/** "Someone" when the buyer's first name is empty (copy rule). */
export function buyerFirstNameOrSomeone(name: string | null | undefined): string {
  return name?.trim() || "Someone";
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Sign-off lines from GIFT_SIGN_OFF ("Drew / CEO, Mully" -> two lines). */
function signOffLines(): string[] {
  return GIFT_SIGN_OFF.split(" / ").map((l) => l.trim());
}

type Block =
  | { kind: "p"; lines: string[] }
  | { kind: "button"; label: string; url: string }
  | { kind: "list"; title: string; items: string[] };

function blocksToText(blocks: Block[]): string {
  return blocks
    .map((b) => {
      if (b.kind === "p") return b.lines.join("\n");
      if (b.kind === "button") return `${b.label}: ${b.url}`;
      return [b.title, ...b.items.map((i) => `- ${i}`)].join("\n");
    })
    .join("\n\n");
}

const FONT = "font-family:Georgia,serif;font-size:16px;line-height:1.6;color:#333";

function blocksToHtml(blocks: Block[], preview: string, subject: string): string {
  const body = blocks
    .map((b) => {
      if (b.kind === "p") {
        return `<p style="margin:0 0 1em 0;line-height:1.6">${b.lines.map(escapeHtml).join("<br>")}</p>`;
      }
      if (b.kind === "button") {
        return (
          `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 1.25em 0"><tr>` +
          `<td style="background:#1F3D2B;border-radius:6px">` +
          `<a href="${escapeHtml(b.url)}" style="display:inline-block;padding:12px 22px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none">${escapeHtml(b.label)}</a>` +
          `</td></tr></table>`
        );
      }
      return (
        `<p style="margin:0 0 0.5em 0;line-height:1.6">${escapeHtml(b.title)}</p>` +
        `<ul style="margin:0 0 1em 0;padding-left:1.25em">${b.items
          .map((i) => `<li style="margin:0 0 0.35em 0;line-height:1.6">${escapeHtml(i)}</li>`)
          .join("")}</ul>`
      );
    })
    .join("");
  return (
    `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>` +
    `<body style="${FONT};max-width:580px;margin:0 auto;padding:20px">` +
    // Inbox preview text, hidden in the body.
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(preview)}</div>` +
    body +
    `</body></html>`
  );
}

export type SeasonStatusLine = "on its way" | "delivered";

export interface RecipientWelcomeArgs {
  recipientFirstName: string | null;
  purchaserFirstName: string | null;
  giftMessage: string | null;
  seasonsTotal: number;
  /** Season the status bullet is about (season 1 at send time). */
  seasonNumber: number;
  seasonStatusLine: SeasonStatusLine;
  /** Every size, optional ones included, already on file. */
  sizesOnFile: boolean;
  /** /gift-address/[token] link. Used only when seasonsTotal > 1. */
  sizesUrl: string | null;
}

/** E1. New recipient welcome. */
export function buildRecipientWelcomeEmail(a: RecipientWelcomeArgs): RenderedGiftEmail {
  const buyer = buyerFirstNameOrSomeone(a.purchaserFirstName);
  const recipient = a.recipientFirstName?.trim() || "there";
  const multi = a.seasonsTotal > 1;
  const note = a.giftMessage?.trim();
  const exchangeLine = "Size exchanges are free. If something doesn't fit, reply here and we'll swap it.";

  // Matches the gift note: "a season" for 1, "{N} seasons" for 2+.
  const gift = seasonsPhrase(a.seasonsTotal);
  const subject = `${buyer} gave you ${gift} of Mully`;
  const preview = multi
    ? "Here's what's coming and the one thing we need from you."
    : "Here's what's coming and how it works.";

  const blocks: Block[] = [
    { kind: "p", lines: [`Hi ${recipient},`] },
    { kind: "p", lines: [`${buyer} gave you ${gift} of Mully Reserve.`] },
  ];
  if (note) blocks.push({ kind: "p", lines: [`Their note: "${note}"`] });
  blocks.push({
    kind: "p",
    lines: [
      multi
        ? "Here's how it works. Each season, a Mully stylist picks golf clothes for you based on your sizes and what you like to wear. Then it ships to you."
        : "Here's how it works. A Mully stylist picks golf clothes for you based on your sizes and what you like to wear, then ships them to you.",
    ],
  });
  if (multi && a.sizesUrl) {
    blocks.push({
      kind: "p",
      lines: [
        a.sizesOnFile
          ? "We have your sizes on file. Take a look in case anything changed."
          : "The one thing we need is your sizes for the next season. It takes about a minute.",
      ],
    });
    blocks.push({ kind: "button", label: a.sizesOnFile ? "Check my sizes" : "Confirm my sizes", url: a.sizesUrl });
  } else {
    // 1 season: no sizes button (nothing left to change on /gift-address),
    // the exchange line here instead, and its duplicate bullet dropped.
    blocks.push({ kind: "p", lines: [exchangeLine] });
  }
  const items = [
    multi ? `Season ${a.seasonNumber} of ${a.seasonsTotal}: ${a.seasonStatusLine}` : `Your season: ${a.seasonStatusLine}`,
    // Not true for a 1-season gift (no next season), so multi only.
    ...(multi ? ["Before each new season, we'll email you a heads-up so you can update your sizes."] : []),
    ...(multi && a.sizesUrl ? [exchangeLine] : []),
  ];
  blocks.push({ kind: "list", title: "What to expect:", items });
  blocks.push({ kind: "p", lines: ["Enjoy the gift,", ...signOffLines()] });
  blocks.push({
    kind: "p",
    lines: ["P.S. Reply with anything you want your stylist to know, like favorite colors or brands, or anything you won't wear."],
  });

  return { subject, preview, text: blocksToText(blocks), html: blocksToHtml(blocks, preview, subject) };
}

export interface FitCheckArgs {
  recipientFirstName: string | null;
  purchaserFirstName: string | null;
  seasonsTotal: number;
  /** /gift-address/[token] link. Used only when seasonsTotal > 1. */
  sizesUrl: string | null;
}

/** E2. Fit check, reply-only (no fit buttons). */
export function buildFitCheckEmail(a: FitCheckArgs): RenderedGiftEmail {
  const buyer = buyerFirstNameOrSomeone(a.purchaserFirstName);
  const recipient = a.recipientFirstName?.trim() || "there";
  const multi = a.seasonsTotal > 1;
  const subject = "How did it fit?";
  const preview = "Just reply. It goes straight to your stylist.";
  const blocks: Block[] = [
    { kind: "p", lines: [`Hi ${recipient},`] },
    {
      kind: "p",
      lines: [`Your ${multi ? "first season" : "season"} from ${buyer} should be with you now. How did it fit?`],
    },
    {
      kind: "p",
      lines: [
        "Just reply and tell me: spot on, a little small or a little big. If one piece was off, tell me which one. Size exchanges are free.",
      ],
    },
  ];
  if (multi && a.sizesUrl) {
    blocks.push({ kind: "p", lines: ["Want to change sizes for your next season?"] });
    blocks.push({ kind: "button", label: "Update my sizes", url: a.sizesUrl });
  }
  blocks.push({ kind: "p", lines: signOffLines() });
  return { subject, preview, text: blocksToText(blocks), html: blocksToHtml(blocks, preview, subject) };
}
