/**
 * "What to wear" guides: course dress code pages (/guides/dress-code/[course])
 * and weather pages (/guides/what-to-wear/[slug]).
 *
 * One config entry per page. Going from 2 pages to 50 means adding entries
 * here, not building more routes. Plan: mully-seo-geo/what-to-wear-engine-plan.md.
 *
 * Copy rules (enforced in tests/ui/wearGuides.test.ts):
 * - Rules come only from the club's own page, quoted word for word, with a
 *   "checked on" date. Every rules row cites a source. If a club recommends,
 *   the page says recommends.
 * - No em dashes, "Mully" never "Mullybox", Reserve is "one curated shipment
 *   each season", never a box. No prices, stock, ship dates, shipping or
 *   cancel terms, and never the word "waterproof".
 * - Generic advice may name a category we don't carry (a thin base layer,
 *   gloves) but never links it. Product slots only name what the shop sells,
 *   and the cards are filled live from Shopify (in stock only).
 *
 * Shared in-stock rule: isProductInStock / isCardInStock from shopCategoryPages.
 */
import type { ShopifyProduct } from "@/lib/shopify";
import type { ShopColorCard } from "@/lib/shopColorCards";
import { ORGANIZATION_ID } from "@/lib/brandJsonLd";
import { SITE_URL } from "@/lib/seo";
import { isCardInStock, isProductInStock } from "@/lib/shopCategoryPages";
import { DRESS_CODE_GUIDES } from "@/lib/wearGuideCourses";
import { WEATHER_GUIDES } from "@/lib/wearGuideWeather";

export type GuideKind = "dress-code" | "weather";

export interface SourceRef {
  id: string;
  /** The club's own page only. */
  url: string;
  label: string;
  /** Verbatim text from the page, also used by a future recheck script. */
  quote: string;
  /** ISO date the quote was last confirmed on the page. */
  checkedOn: string;
}

/** The club's own verb for the rule ("required", "recommended", "not permitted", "discouraged"...). Never stronger than the source. */
export type RuleStrength = string;

export interface RuleRow {
  area: string;
  /** Plain restatement of the club's own wording. */
  rule: string;
  strength: RuleStrength;
  /** SourceRef.id. Required: rows without a source are not allowed. */
  sourceId: string;
}

export interface OutfitSlot {
  slot: "base" | "mid" | "outer" | "bottoms" | "accessories";
  label: string;
  collection: string;
  productTypes: string[];
  /** Cards from this slot (1 or 2). */
  max: number;
  /**
   * Optional: only these product handles, in this order. Used when the copy
   * makes a product claim (e.g. "water-repellent") that only some products in
   * the type carry, per their own Shopify description.
   */
  handles?: string[];
  /**
   * Optional: rank these handles first, then fall back to the rest of the
   * slot's types. Used to vary products across pages without hiding the
   * block when a preferred piece sells out.
   */
  prefer?: string[];
}

export interface GuideFaq {
  q: string;
  a: string;
  /** Optional inline link: the first occurrence of `text` inside `a` renders as a link. */
  link?: { text: string; href: string };
}

export interface GuideSection {
  heading: string;
  paragraphs: string[];
  /** Optional verbatim quote from a source, shown with its citation. */
  quoteSourceId?: string;
}

export interface WearGuide {
  kind: GuideKind;
  slug: string;
  path: string;
  /** <title>, 60 characters or fewer. */
  title: string;
  /** Meta description, 155 characters or fewer. */
  description: string;
  h1: string;
  /** Short label for breadcrumbs and hub cards. */
  label: string;
  /** Direct answer: 2 to 4 sentences, 75 words or fewer. */
  answer: string;
  course?: { name: string; state: string; officialUrl: string };
  rules?: RuleRow[];
  /** Under the rules table (dress code) or as the band card (weather). */
  sections: GuideSection[];
  sources: SourceRef[];
  /** Weather pages: the band card ("On the first tee", "When to shed a layer"). */
  band?: { label: string; items: { heading: string; text: string }[] };
  outfit: { heading: string; intro: string; slots: OutfitSlot[] };
  faqs: GuideFaq[];
  related: { label: string; href: string }[];
  /** Latest checkedOn (or copy edit) date, ISO. Drives dateModified and the sitemap. */
  updatedOn: string;
}

export const STYLIST_CTA = { label: "Get a stylist-picked Reserve", href: "/subscription" } as const;
export const OUTFIT_MIN = 3;
export const OUTFIT_MAX = 4;
/** CRO rule: the same stylist panel copy on every guide. */
export const STYLIST_PANEL = {
  heading: "Want a stylist to pick your pieces?",
  body: "Take the style quiz and a Mully stylist picks your pieces. Mully Reserve is one curated shipment each season.",
} as const;
/** Dress code pages need at least this many sourced rules to publish. */
export const MIN_SOURCED_RULES = 3;

export const WEAR_GUIDES: WearGuide[] = [...DRESS_CODE_GUIDES, ...WEATHER_GUIDES];

export const WEAR_GUIDE_HUBS = {
  "dress-code": {
    path: "/guides/dress-code",
    label: "Golf dress codes",
    title: "Golf Course Dress Codes, Checked at the Source | Mully",
    description:
      "Golf course dress codes quoted word for word from each club's own website, with the date we checked. Shirts, shorts, denim, shoes and dining rules.",
    h1: "Golf Course Dress Codes",
    intro:
      "Each page quotes the club's own published rules, links to the page we read and shows the date we checked it. Rules change, so confirm with the golf shop before your round.",
  },
  weather: {
    path: "/guides/what-to-wear",
    label: "What to wear golfing",
    title: "What to Wear Golfing in Cold Weather, by Temperature | Mully",
    description:
      "What to wear golfing in cold weather, one temperature at a time: base, mid and outer layers, and when to shed each one on the course.",
    h1: "What to Wear Golfing, by Temperature",
    intro:
      "One page per temperature, built on the same base, mid and outer layer system. Each one names the moment a layer comes off.",
  },
} as const;

export const WEAR_GUIDE_PATHS = WEAR_GUIDES.map((g) => g.path);
export const WEAR_GUIDE_HUB_PATHS = Object.values(WEAR_GUIDE_HUBS).map((h) => h.path);

export function getWearGuide(kind: GuideKind, slug: string): WearGuide | undefined {
  return WEAR_GUIDES.find((g) => g.kind === kind && g.slug === slug);
}

export function guidesOfKind(kind: GuideKind): WearGuide[] {
  return WEAR_GUIDES.filter((g) => g.kind === kind);
}

export function hubFor(kind: GuideKind) {
  return kind === "dress-code" ? WEAR_GUIDE_HUBS["dress-code"] : WEAR_GUIDE_HUBS.weather;
}

export function sourceById(guide: WearGuide, id: string): SourceRef | undefined {
  return guide.sources.find((s) => s.id === id);
}

/** "2026-12-07" to "Dec 7, 2026", in UTC so server and client agree. */
export function formatCheckedOn(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** Latest checked-on date across the page's sources. */
export function latestCheckedOn(guide: WearGuide): string | undefined {
  return guide.sources.map((s) => s.checkedOn).sort().at(-1);
}

/* ------------------------------------------------------------------ */
/* Outfit selection                                                    */
/* ------------------------------------------------------------------ */

export interface OutfitPick<C> {
  slot: OutfitSlot;
  card: C;
}

type CardLike = Pick<ShopColorCard, "variants" | "cardColor"> & { slug: string; collection: string };

/**
 * Fill the outfit from live cards, slot by slot. Only in-stock cards
 * (isCardInStock, which applies the isProductInStock rule to the card's
 * color) are used, one card per product, no product twice. Capped at
 * OUTFIT_MAX. Returns [] when fewer than OUTFIT_MIN qualify, so the block hides.
 */
export function selectOutfit<C extends CardLike>(
  slots: OutfitSlot[],
  cardsByCollection: Record<string, C[]>,
): OutfitPick<C>[] {
  const used = new Set<string>();
  const picks: OutfitPick<C>[] = [];
  for (const slot of slots) {
    const cards = cardsByCollection[slot.collection] ?? [];
    // The slot's type order first (e.g. long-sleeve polo before polo), collection order within each type.
    const ofType = slot.productTypes.flatMap((t) =>
      cards.filter((c) => (c.collection || "").trim().toLowerCase() === t.toLowerCase()),
    );
    const ranked = slot.handles
      ? slot.handles.flatMap((h) => ofType.filter((c) => c.slug === h))
      : slot.prefer
        ? [
            ...slot.prefer.flatMap((h) => ofType.filter((c) => c.slug === h)),
            ...ofType.filter((c) => !slot.prefer!.includes(c.slug)),
          ]
        : ofType;
    let n = 0;
    for (const card of ranked) {
      if (n >= slot.max || picks.length >= OUTFIT_MAX) break;
      if (used.has(card.slug) || !isCardInStock(card)) continue;
      used.add(card.slug);
      picks.push({ slot, card });
      n++;
    }
  }
  return picks.length >= OUTFIT_MIN ? picks : [];
}

/** Products a guide needs, filtered to in stock before cards are built. */
export function inStockProducts(products: ShopifyProduct[]): ShopifyProduct[] {
  return products.filter(isProductInStock);
}

/* ------------------------------------------------------------------ */
/* Structured data                                                     */
/* ------------------------------------------------------------------ */

export function guideBreadcrumbJsonLd(guide: WearGuide) {
  const hub = hubFor(guide.kind);
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: hub.label, item: `${SITE_URL}${hub.path}` },
      { "@type": "ListItem", position: 3, name: guide.h1, item: `${SITE_URL}${guide.path}` },
    ],
  };
}

export function guideArticleJsonLd(guide: WearGuide) {
  const url = `${SITE_URL}${guide.path}`;
  const citations = [...new Set(guide.sources.map((s) => s.url))];
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.h1,
    description: guide.description,
    dateModified: guide.updatedOn,
    mainEntityOfPage: url,
    url,
    author: { "@type": "Organization", name: "Mully", url: SITE_URL },
    publisher: { "@id": ORGANIZATION_ID, "@type": "Organization", name: "Mully", url: SITE_URL },
    ...(guide.course
      ? { about: { "@type": "GolfCourse", name: guide.course.name, sameAs: guide.course.officialUrl } }
      : {}),
    ...(citations.length ? { citation: citations } : {}),
  };
}

export function guideFaqJsonLd(guide: WearGuide) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: guide.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

/** ItemList of the products actually rendered (in stock at render time). No prices. */
export function guideItemListJsonLd(guide: WearGuide, products: { slug: string; name: string; brand: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: guide.outfit.heading,
    url: `${SITE_URL}${guide.path}`,
    numberOfItems: products.length,
    itemListElement: products.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${SITE_URL}/shop/${p.slug}`,
      name: p.name.startsWith(p.brand) ? p.name : `${p.brand} ${p.name}`,
    })),
  };
}

export function hubJsonLd(kind: GuideKind) {
  const hub = hubFor(kind);
  const guides = guidesOfKind(kind);
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: hub.h1,
    description: hub.description,
    url: `${SITE_URL}${hub.path}`,
    publisher: { "@id": ORGANIZATION_ID, "@type": "Organization", name: "Mully", url: SITE_URL },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: guides.length,
      itemListElement: guides.map((g, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}${g.path}`, name: g.h1 })),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Tracking helpers                                                    */
/* ------------------------------------------------------------------ */

const AI_HOSTS = ["chatgpt.com", "chat.openai.com", "perplexity.ai", "gemini.google.com", "copilot.microsoft.com", "claude.ai"];

const AI_UTM_NAMES = ["chatgpt", "openai", "perplexity", "gemini", "copilot", "claude"];

export type ReferrerClass = "google" | "ai" | "pinterest" | "reddit" | "direct" | "internal" | "other";

/** Classify where a guide visit came from. utm_source wins for AI tools (ChatGPT adds utm_source=chatgpt.com). */
export function referrerClass(referrer: string, utmSource?: string | null, ownHost = "www.mymully.com"): ReferrerClass {
  const utm = (utmSource || "").toLowerCase();
  if (utm && (AI_HOSTS.some((h) => utm.includes(h)) || AI_UTM_NAMES.some((n) => utm.includes(n)))) return "ai";
  if (!referrer) return "direct";
  let host = "";
  try { host = new URL(referrer).hostname.toLowerCase(); } catch { return "other"; }
  if (AI_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return "ai";
  if (host === ownHost || host.endsWith("mymully.com")) return "internal";
  if (/(^|\.)google\./.test(host)) return "google";
  if (host.includes("pinterest.")) return "pinterest";
  if (host.includes("reddit.com")) return "reddit";
  return "other";
}

/** [label](/path) links inside section paragraphs. Only same-site paths. */
export const INLINE_LINK = /\[([^\]]+)\]\((\/[^)\s]*)\)/g;

export function plainGuideText(text: string): string {
  return text.replace(INLINE_LINK, "$1");
}

/** Every piece of visible copy, for the copy-rule tests. */
export function guideCopy(guide: WearGuide): string {
  return [
    guide.title, guide.description, guide.h1, guide.answer,
    ...(guide.rules ?? []).map((r) => `${r.area} ${r.rule} ${r.strength}`),
    ...guide.sections.flatMap((s) => [s.heading, ...s.paragraphs.map(plainGuideText)]),
    ...(guide.band?.items ?? []).flatMap((i) => [i.heading, i.text]),
    guide.outfit.heading, guide.outfit.intro, ...guide.outfit.slots.map((s) => s.label),
    ...guide.faqs.flatMap((f) => [f.q, f.a]),
    ...guide.related.map((r) => r.label),
    STYLIST_PANEL.heading, STYLIST_PANEL.body,
  ].join(" ");
}
