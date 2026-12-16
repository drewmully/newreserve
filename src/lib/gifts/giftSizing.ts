/**
 * Reserve sizing fields shared by the Gift a Season purchase form (Step 2),
 * the /gift-address update page and the server. Same fields and options as
 * the existing /gift-sizing form (shirt, waist, inseam, shoe, glove size,
 * glove hand, notes) so the stylist sees the usual sizing on every order.
 *
 * Client safe: no server-only imports.
 */

export const SIZING_OPTIONS = {
  shirt: ["S", "M", "L", "XL", "XXL"],
  waist: ["28", "30", "32", "34", "36", "38", "40"],
  inseam: ['28"', '30"', '32"', '34"'],
  shoe: ["7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13"],
  glove_size: ["S", "M", "ML", "L", "XL"],
  glove_hand: ["Left", "Right"],
} as const;

export type SizingKey = keyof typeof SIZING_OPTIONS;

/**
 * Only shirt is required at purchase (low friction for gifters; Drew, 11/27).
 * The rest are optional; the stylist sees which are blank, and the
 * /gift-address link prompts the recipient to fill them in.
 */
export const SIZING_FIELDS: Array<{ key: SizingKey; label: string; short: string; required: boolean }> = [
  { key: "shirt", label: "Shirt size", short: "Shirt", required: true },
  { key: "waist", label: "Pant waist", short: "Waist", required: false },
  { key: "inseam", label: "Pant inseam", short: "Inseam", required: false },
  { key: "shoe", label: "Shoe size (US)", short: "Shoe", required: false },
  { key: "glove_size", label: "Glove size", short: "Glove", required: false },
  { key: "glove_hand", label: "Glove hand", short: "Glove hand", required: false },
];

export const REQUIRED_SIZING_FIELDS = SIZING_FIELDS.filter((f) => f.required);
export const OPTIONAL_SIZING_FIELDS = SIZING_FIELDS.filter((f) => !f.required);

/** Line item property key listing optional sizes left blank. */
export const SIZES_TO_CONFIRM_KEY = "Sizes to confirm";

export interface GiftSizing {
  shirt: string;
  waist: string;
  inseam: string;
  shoe: string;
  glove_size: string;
  glove_hand: string;
  notes: string;
}

export const EMPTY_SIZING: GiftSizing = {
  shirt: "",
  waist: "",
  inseam: "",
  shoe: "",
  glove_size: "",
  glove_hand: "",
  notes: "",
};

export const SIZING_NOTES_MAX = 300;

/**
 * Keep only known keys with allowed values (notes: trimmed free text).
 * Unknown or out-of-range values are dropped, never stored.
 */
export function sanitizeSizing(input: unknown): GiftSizing {
  const out: GiftSizing = { ...EMPTY_SIZING };
  if (!input || typeof input !== "object") return out;
  const src = input as Record<string, unknown>;
  for (const f of SIZING_FIELDS) {
    const v = typeof src[f.key] === "string" ? (src[f.key] as string).trim() : "";
    if ((SIZING_OPTIONS[f.key] as readonly string[]).includes(v)) out[f.key] = v;
  }
  if (typeof src.notes === "string") out.notes = src.notes.trim().slice(0, SIZING_NOTES_MAX);
  return out;
}

/** Required fields still missing, as display labels (shirt). */
export function missingSizing(s: GiftSizing): string[] {
  return REQUIRED_SIZING_FIELDS.filter((f) => !s[f.key]).map((f) => f.label);
}

/** Optional fields left blank, as display labels. */
export function missingOptionalSizing(s: GiftSizing): string[] {
  return OPTIONAL_SIZING_FIELDS.filter((f) => !s[f.key]).map((f) => f.label);
}

/** Required sizes are in (enough to ship). */
export function isSizingComplete(s: GiftSizing): boolean {
  return missingSizing(s).length === 0;
}

/** Every size, optional ones included. */
export function isSizingFullyComplete(s: GiftSizing): boolean {
  return isSizingComplete(s) && missingOptionalSizing(s).length === 0;
}

/** Every blank size (required first, then optional), as display labels. */
export function allMissingSizing(sizing: unknown): string[] {
  const s = sanitizeSizing(sizing ?? {});
  return [...missingSizing(s), ...missingOptionalSizing(s)];
}

/** Gift statuses where the recipient has not submitted sizing yet. */
export const PENDING_SIZING_STATUSES: readonly string[] = ["pending_recipient_email", "recipient_emailed"];

/**
 * The recipient has not sized yet: no sizing object (or no size in it), or
 * a pending-sizing status. Blank sizes are expected there, not incomplete.
 * Season gifts are sized by the gifter at checkout, so they never match.
 */
export function awaitingRecipientSizing(g: { sizing?: unknown; status?: string | null }): boolean {
  if (g.status && PENDING_SIZING_STATUSES.includes(g.status)) return true;
  if (!g.sizing || typeof g.sizing !== "object") return true;
  const s = sanitizeSizing(g.sizing);
  return SIZING_FIELDS.every((f) => !s[f.key]);
}

/** Blank sizes to flag for a gift ([] while awaiting recipient sizing). */
export function giftBlankSizes(g: { sizing?: unknown; status?: string | null }): string[] {
  return awaitingRecipientSizing(g) ? [] : allMissingSizing(g.sizing);
}

/**
 * Admin "N gifts with blank sizes": flagged open gift ids (whole collection)
 * unioned with open rows on the current page whose sizing has blanks.
 * Cancelled and completed gifts are left out.
 */
export function countSizesIncomplete(
  flaggedIds: Iterable<string>,
  rows: Array<{ shopify_order_id: string; status: string; sizes_incomplete: boolean }>
): number {
  const ids = new Set(flaggedIds);
  for (const r of rows) {
    if (r.sizes_incomplete && r.status !== "cancelled" && r.status !== "completed") ids.add(r.shopify_order_id);
  }
  return ids.size;
}

/** Shopify order tag for gift orders with any size blank (ops flag). */
export const GIFT_SIZES_INCOMPLETE_TAG = "gift-sizes-incomplete";

/**
 * True when any size is blank, optional ones included. Drives the
 * gift-sizes-incomplete order tag and the gift doc's sizes_incomplete flag.
 */
export function isGiftSizesIncomplete(sizing: unknown): boolean {
  return !isSizingFullyComplete(sanitizeSizing(sizing ?? {}));
}

/**
 * "shoe size, glove hand": the blank-sizes list format used in emails.
 * Parentheticals like "(US)" are dropped so lowercasing never yields "(us)".
 */
export function formatMissingSizesList(labels: string[]): string {
  return labels
    .map((l) => l.replace(/\s*\([^)]*\)/g, "").trim().toLowerCase())
    .filter(Boolean)
    .join(", ");
}

export function requiredSizingCount(s: GiftSizing): { done: number; total: number } {
  const total = REQUIRED_SIZING_FIELDS.length;
  return { done: total - missingSizing(s).length, total };
}

/** One-line summary for order notes, admin and emails. */
export function formatSizingLine(s: Partial<GiftSizing> | null | undefined): string {
  if (!s) return "";
  const parts = [
    s.shirt && `Shirt ${s.shirt}`,
    s.waist && `Waist ${s.waist}`,
    s.inseam && `Inseam ${s.inseam}`,
    s.shoe && `Shoe ${s.shoe}`,
    s.glove_size && `Glove ${s.glove_size}${s.glove_hand ? ` ${s.glove_hand}` : ""}`,
    !s.glove_size && s.glove_hand && `Glove hand ${s.glove_hand}`,
  ].filter(Boolean);
  return parts.join(", ");
}

/**
 * Line item properties for the stylist (shown on the Shopify order and the
 * packing slip). Readable keys; blanks are omitted.
 */
export function sizingLineAttributes(s: GiftSizing): Array<{ key: string; value: string }> {
  const attrs = SIZING_FIELDS.map((f) => ({ key: f.short, value: s[f.key] }));
  if (s.notes) attrs.push({ key: "Fit notes", value: s.notes });
  const blank = OPTIONAL_SIZING_FIELDS.filter((f) => !s[f.key]).map((f) => f.short);
  if (blank.length) attrs.push({ key: SIZES_TO_CONFIRM_KEY, value: blank.join(", ") });
  return attrs.filter((a) => a.value !== "");
}

/** Read sizing back from line item properties and/or note attributes. */
export function sizingFromAttributes(
  attrs: Array<{ name?: string; key?: string; value?: string | null }> | null | undefined
): GiftSizing {
  const map = new Map<string, string>();
  for (const a of attrs ?? []) {
    const k = (a.name ?? a.key ?? "").trim().toLowerCase();
    const v = (a.value ?? "").trim();
    if (k && v) map.set(k, v);
  }
  const raw: Record<string, string> = {};
  for (const f of SIZING_FIELDS) {
    raw[f.key] = map.get(f.short.toLowerCase()) ?? map.get(`gift_size_${f.key}`) ?? "";
  }
  raw.notes = map.get("fit notes") ?? map.get("gift_size_notes") ?? "";
  return sanitizeSizing(raw);
}
