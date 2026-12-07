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

export type RuleStrength = "asked" | "welcome" | "not welcome" | "recommended, not required" | "no firm code";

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
  /** Direct answer: 2 or 3 sentences, 50 words or fewer. */
  answer: string;
  course?: { name: string; state: string; officialUrl: string };
  rules?: RuleRow[];
  /** Under the rules table (dress code) or as the band card (weather). */
  sections: GuideSection[];
  sources: SourceRef[];
  band?: { tempF: number; firstTee: string; shed: string };
  outfit: { heading: string; intro: string; slots: OutfitSlot[] };
  stylistCta: { heading: string; body: string };
  faqs: GuideFaq[];
  related: { label: string; href: string }[];
  /** Latest checkedOn (or copy edit) date, ISO. Drives dateModified and the sitemap. */
  updatedOn: string;
}

export const STYLIST_CTA = { label: "Get a stylist-picked Reserve", href: "/subscription" } as const;
export const OUTFIT_MIN = 3;
export const OUTFIT_MAX = 4;

const PEBBLE_FAQ_URL = "https://www.pebblebeach.com/plan-my-trip/frequently-asked-questions/";

export const WEAR_GUIDES: WearGuide[] = [
  {
    kind: "dress-code",
    slug: "pebble-beach",
    path: "/guides/dress-code/pebble-beach",
    title: "Pebble Beach Dress Code: Golf Rules, Checked | Mully",
    description:
      "The Pebble Beach golf dress code, quoted from the resort's own FAQ: golf shirt, no denim, cargo or sweats, soft spikes recommended. Covers Spyglass Hill.",
    h1: "Pebble Beach Dress Code",
    label: "Pebble Beach",
    answer:
      "Pebble Beach asks golfers to wear a golf shirt and equivalent outerwear at every golf facility except The Hay. Shorts and pants are both welcome, as long as they are not denim, cargo or sweats. Soft spikes are recommended, not required.",
    course: { name: "Pebble Beach Golf Links", state: "CA", officialUrl: PEBBLE_FAQ_URL },
    sources: [
      {
        id: "pb-dress",
        url: PEBBLE_FAQ_URL,
        label: "Pebble Beach Resorts FAQ",
        quote:
          "At all golf facilities except The Hay, which has no firm dress code, guests are asked to wear a golf shirt and equivalent outerwear. Both shorts and pants are welcome, so long as they are not denim, cargo, or sweats.",
        checkedOn: "2026-12-07",
      },
      {
        id: "pb-spikes",
        url: PEBBLE_FAQ_URL,
        label: "Pebble Beach Resorts FAQ",
        quote: "Soft spikes are recommended, but not required.",
        checkedOn: "2026-12-07",
      },
      {
        id: "pb-weather",
        url: PEBBLE_FAQ_URL,
        label: "Pebble Beach Resorts FAQ",
        quote:
          "The average high temperatures at Pebble Beach range from 58-70 degrees Fahrenheit year-round, but can vary throughout the day. Mornings can be foggy; afternoons are often warmer. It is best to dress in layers and carry a water-resistant wind shirt or jacket.",
        checkedOn: "2026-12-07",
      },
    ],
    rules: [
      { area: "Shirts", rule: "A golf shirt", strength: "asked", sourceId: "pb-dress" },
      { area: "Outerwear", rule: "Equivalent outerwear", strength: "asked", sourceId: "pb-dress" },
      { area: "Shorts and pants", rule: "Both shorts and pants", strength: "welcome", sourceId: "pb-dress" },
      { area: "Denim, cargo, sweats", rule: "Shorts or pants in denim, cargo or sweats", strength: "not welcome", sourceId: "pb-dress" },
      { area: "Shoes", rule: "Soft spikes", strength: "recommended, not required", sourceId: "pb-spikes" },
      { area: "The Hay", rule: "The resort's short course has no firm dress code", strength: "no firm code", sourceId: "pb-dress" },
    ],
    sections: [
      {
        heading: "Spyglass Hill",
        paragraphs: [
          "Spyglass Hill Golf Course is one of the Pebble Beach Resorts courses, and the resort's FAQ applies one dress code to all of its golf facilities except The Hay. So the Spyglass rules are the Pebble Beach rules: a golf shirt, equivalent outerwear, and shorts or pants that are not denim, cargo or sweats.",
          "Spyglass sits in the pines and Pebble runs along the water, so plan for one more layer on the morning tee than the forecast suggests.",
        ],
      },
      {
        heading: "Dressing for the weather",
        paragraphs: [
          "The resort's own advice is to dress in layers. A polo, a quarter-zip and a vest cover a foggy 8 a.m. start, and the vest comes off once the fog burns off and the afternoon warms up.",
        ],
        quoteSourceId: "pb-weather",
      },
    ],
    outfit: {
      heading: "A Pebble Beach outfit, in stock now",
      intro: "Every piece passes the resort's golf dress code. Cards show only what ships from stock today.",
      slots: [
        { slot: "base", label: "Golf shirt", collection: "shop-tops", productTypes: ["Polo", "Long Sleeve Polo"], max: 1 },
        { slot: "mid", label: "Layer for the fog", collection: "shop-outerwear", productTypes: ["Quarter Zip", "Half Zip"], max: 1 },
        { slot: "bottoms", label: "Pants (no denim, cargo or sweats)", collection: "shop-bottoms", productTypes: ["Pants"], max: 1 },
        { slot: "outer", label: "Vest or jacket", collection: "shop-outerwear", productTypes: ["Vest", "Jacket"], max: 1 },
      ],
    },
    stylistCta: {
      heading: "Want a stylist to build your Pebble Beach kit?",
      body: "Take the style quiz and a Mully stylist picks your pieces. Mully Reserve is one curated shipment each season.",
    },
    faqs: [
      {
        q: "Can you wear jeans at Pebble Beach?",
        a: "Not on the golf course. The Pebble Beach Resorts FAQ says shorts and pants are welcome so long as they are not denim, cargo or sweats. The Hay is the one golf facility with no firm dress code.",
      },
      {
        q: "Can you wear shorts at Pebble Beach?",
        a: "Yes. The resort's FAQ says both shorts and pants are welcome, as long as they are not denim, cargo or sweats.",
      },
      {
        q: "Do you need golf shoes at Pebble Beach?",
        a: "The FAQ only covers spikes: soft spikes are recommended, but not required.",
      },
      {
        q: "Is the dress code the same at Spyglass Hill?",
        a: "Yes. The FAQ's golf dress code covers all of the resort's golf facilities except The Hay, and Spyglass Hill is one of the resort's courses.",
      },
      {
        q: "What should I wear for a morning round at Pebble Beach?",
        a: "Layers. The resort says mornings can be foggy and afternoons are often warmer. Our 50 degree golf guide covers what to wear and when to shed it.",
        link: { text: "50 degree golf guide", href: "/guides/what-to-wear/golf-in-50-degrees" },
      },
    ],
    related: [
      { label: "What to wear golfing in 50 degrees", href: "/guides/what-to-wear/golf-in-50-degrees" },
      { label: "Private club? Read the unspoken rules", href: "/blog/what-to-wear-private-golf-club-dress-code" },
      { label: "All golf dress code guides", href: "/guides/dress-code" },
      { label: "Golf quarter-zips", href: "/shop/quarter-zips" },
    ],
    updatedOn: "2026-12-07",
  },
  {
    kind: "weather",
    slug: "golf-in-50-degrees",
    path: "/guides/what-to-wear/golf-in-50-degrees",
    title: "What to Wear Golfing in 50 Degree Weather | Mully",
    description:
      "What to wear golfing in 50 degrees: a long-sleeve polo, a quarter-zip or sweater, a vest you shed by the turn, and pants. The layer logic, plus pieces in stock.",
    h1: "What to Wear Golfing in 50 Degrees",
    label: "50 degrees",
    answer:
      "At 50 degrees, wear a long-sleeve polo, a quarter-zip or golf sweater over it, and pants. Add a vest for the first few holes and put it in the bag once the sun is up, usually around the turn.",
    sources: [],
    band: {
      tempF: 50,
      firstTee:
        "50 degrees on the first tee feels colder than it sounds, especially with dew on the grass and the sun still low. Your hands and core feel it first, and a stiff first swing is the usual cost.",
      shed:
        "By the 6th hole you're warm from walking. By the turn the vest goes in the bag. If it stays gray and breezy, keep the vest on and unzip the quarter-zip instead.",
    },
    sections: [
      {
        heading: "The layer logic",
        paragraphs: [
          "Base: a long-sleeve polo, or a short-sleeve polo with a thin base layer from your own drawer underneath. The collar keeps you inside nearly every dress code.",
          "Mid: a merino or stretch quarter-zip, or a golf sweater. This is the layer that does the work, so pick one you can swing in without it riding up.",
          "Outer: a vest. It keeps your core warm and leaves your arms free to turn, and it's the easiest layer to stash.",
          "Bottoms: chinos or five-pocket performance pants. Shorts are for 60 and up.",
          "Hands: a pair of winter golf gloves or cart mitts between shots helps on a cold morning. Take them off to putt.",
        ],
      },
      {
        heading: "The full system",
        paragraphs: [
          "Base, mid and outer is the same system golfers use at every temperature, just with different weights. Our [layering system guide](/blog/major-week-layering-system-golf-2026) walks through it, and [quarter zip vs hoodie](/blog/golf-quarter-zip-vs-hoodie) covers which mid layer works where.",
        ],
      },
    ],
    outfit: {
      heading: "A 50 degree outfit, in stock now",
      intro: "One piece per layer. Cards show only what ships from stock today.",
      slots: [
        { slot: "base", label: "Base: long-sleeve polo", collection: "shop-tops", productTypes: ["Long Sleeve Polo", "Polo"], max: 1 },
        { slot: "mid", label: "Mid: quarter-zip or sweater", collection: "shop-outerwear", productTypes: ["Quarter Zip", "Half Zip", "Sweater"], max: 1 },
        { slot: "outer", label: "Outer: vest", collection: "shop-outerwear", productTypes: ["Vest"], max: 1 },
        { slot: "bottoms", label: "Bottoms: pants", collection: "shop-bottoms", productTypes: ["Pants"], max: 1 },
      ],
    },
    stylistCta: {
      heading: "Want a stylist to build your cold-morning kit?",
      body: "Take the style quiz and a Mully stylist picks your layers. Mully Reserve is one curated shipment each season.",
    },
    faqs: [
      {
        q: "Is 50 degrees too cold to golf?",
        a: "No. 50 degrees is very playable with three layers. The ball flies a little shorter in cold air, so many golfers take one more club.",
      },
      {
        q: "Should I wear a jacket golfing in 50 degrees?",
        a: "Usually a vest is better. It keeps your core warm without sleeves on your swing. Save a jacket for wind or rain.",
      },
      {
        q: "Can I wear shorts golfing in 50 degrees?",
        a: "You can, but most golfers wear pants until it's closer to 60. Chinos or five-pocket performance pants keep you warm without bulk.",
      },
      {
        q: "What should I wear golfing in spring?",
        a: "Spring swings from the 40s to the 70s in one week. Our spring golf guide covers each temperature.",
        link: { text: "spring golf guide", href: "/blog/what-to-wear-golfing-in-spring" },
      },
    ],
    related: [
      { label: "Pebble Beach dress code", href: "/guides/dress-code/pebble-beach" },
      { label: "What to wear golfing in spring", href: "/blog/what-to-wear-golfing-in-spring" },
      { label: "All what to wear guides", href: "/guides/what-to-wear" },
      { label: "Golf vests", href: "/shop/vests" },
    ],
    updatedOn: "2026-12-07",
  },
];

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
    const ranked = slot.productTypes.flatMap((t) =>
      cards.filter((c) => (c.collection || "").trim().toLowerCase() === t.toLowerCase()),
    );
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
    ...(guide.rules ?? []).map((r) => `${r.area} ${r.rule}`),
    ...guide.sections.flatMap((s) => [s.heading, ...s.paragraphs.map(plainGuideText)]),
    guide.band?.firstTee ?? "", guide.band?.shed ?? "",
    guide.outfit.heading, guide.outfit.intro, ...guide.outfit.slots.map((s) => s.label),
    guide.stylistCta.heading, guide.stylistCta.body,
    ...guide.faqs.flatMap((f) => [f.q, f.a]),
    ...guide.related.map((r) => r.label),
  ].join(" ");
}
