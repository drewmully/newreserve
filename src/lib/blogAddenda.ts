/**
 * Code-level additions to Supabase Journal posts (SEO tasks s06, s07, s09).
 * Kept in the repo so every change is a reviewable, revertible PR and the
 * live blog_posts rows stay untouched.
 *
 * Paragraph text supports one inline syntax: [label](/internal-path).
 * Only same-site paths starting with "/" become links.
 */
import type { BlogSection } from "@/app/blog/posts";

export type BlogAddendum =
  /** Append paragraphs to the end of an existing section, matched by heading. */
  | { kind: "append"; heading: string; paragraphs: string[] }
  /** Insert a new section after an existing heading (or at the end if null). */
  | { kind: "section"; after: string | null; section: BlogSection }
  /** Replace every paragraph of an existing section, matched by heading. */
  | { kind: "replace"; heading: string; paragraphs: string[] };

/** One row of a scannable comparison table. Cells support [label](url) links. */
export interface BlogComparisonRow {
  service: string;
  model: string;
  cadence: string;
  brands: string;
  bestFor: string;
}

export interface BlogComparison {
  caption: string;
  rows: BlogComparisonRow[];
  /** Shown under the table. Supports [label](url) links. */
  note?: string;
}

/** Visible FAQ block, also emitted as FAQPage JSON-LD. Answers support [label](url) links. */
export interface BlogFaqItem {
  q: string;
  a: string;
}

/** Post-level text overrides (intro, highlights, closing) for stale Supabase copy. */
export interface BlogPostOverride {
  /** Visible dek under the title and the meta description. */
  excerpt?: string;
  intro?: string;
  highlights?: string[];
  closing?: string;
  /** ISO date of the last substantive code-level edit (Article dateModified). */
  dateModified?: string;
  /** Rendered after the intro and highlights. */
  comparison?: BlogComparison;
  /** Rendered after the last section, before the closing. */
  faq?: { heading: string; items: BlogFaqItem[] };
}

export const BLOG_ADDENDA: Record<string, BlogAddendum[]> = {
  // s09: answer "brands like peter millar" in the Greyson vs. Peter Millar post.
  // Every brand below is carried in the Mully Shop; copy is drawn from each PDP.
  "greyson-vs-peter-millar-golf-comparison": [
    {
      kind: "section",
      after: "On-Course Performance",
      section: {
        heading: "Brands like Peter Millar",
        paragraphs: [
          "Peter Millar's appeal is a polo that looks as right in the dining room as it does on the first tee. These brands, all carried in the [Mully Shop](/shop), cover the same ground from different angles.",
          "Rhone: The [Commuter Polo](/shop/rhone-commuter-polo) pairs four-way stretch with a wrinkle-releasing finish and a hidden-button collar. It is cut slim, closer to Crown Crafted than to Summer Comfort.",
          "Sloat: The [Merino Polo](/shop/sloat-merino-polo) is 200 gsm RWS-certified merino jersey sewn in Portugal. It is a natural-fiber answer to Peter Millar's performance jersey, with a soft drape that regulates temperature through a full round.",
          "Olydoe: The [OG Supima Hollow Polo](/shop/olydoe-og-supima-hollow-polo) uses American-grown Supima cotton with a hollow yarn that lets moisture move through. Softly structured, with fine stripes, for the golfer who wants cotton over synthetics.",
          "Technically Golf: The [Performance Polo](/shop/technically-golf-performance-polo) is lightweight nylon-spandex piqué with permanent collar stays, so the collar holds its shape from the first tee to the 19th hole.",
          "Quiet Golf: The [Remy Polo](/shop/quiet-golf-remy-polo-active-pique) is a 96% polyester, 4% spandex active piqué with a three-button collar and shell buttons. It is the closest match here to Peter Millar's poly-spandex stretch.",
          "Duck Head: The [Gold School Chino](/shop/duckhead-classic-fit-gold-school-chino-khaki) comes in a classic fit with your choice of waist and inseam, in khaki. It is the pant to wear with any of the polos above.",
        ],
      },
    },
    // s10: gift guide link.
    {
      kind: "append",
      heading: "Brands like Peter Millar",
      paragraphs: ["Shopping for a Peter Millar fan? The chino and several of these brands are in our [golf gifts for men](/shop/gifts), sorted by price."],
    },
    // 2026-12 money pages: the end panel is the one next step, so the
    // Reserve pricing pitch is cut from the verdict (the other paragraphs
    // are the live row's text, unchanged).
    {
      kind: "replace",
      heading: "The Verdict: Who Should Wear What",
      paragraphs: [
        "Buy Greyson if you play a lot, play hard, and want clothing that performs first and turns heads second. Buy it if you gravitate toward athletic fits, appreciate bolder color choices, and do not mind a brand with a clear personality. The Yulin polo in a solid color reads as premium without the graphic excess of some of Greyson's more aggressive prints. Start there.",
        "Buy Peter Millar if your golf life extends to the dining room, the office on Fridays, or a member-guest where the dress code matters and your host will notice. The Hales Performance polo in white or navy is the kind of shirt that makes you look like you belong at any private club in the country, regardless of whether you shot 72 or 92. If you only buy one Peter Millar polo, buy it in the Summer Comfort line in a neutral color. It will earn its keep far beyond the course.",
        "The honest answer is that a complete golf wardrobe has room for both. Greyson handles the rounds you care about playing well. Peter Millar handles everything else.",
      ],
    },
  ],
  // s07: answer "golf mystery box" in the subscription comparison post.
  // Price intentionally links to /subscription (no hard-coded prices).
  "best-golf-subscription-boxes-2026-compared": [
    // 2026-11-11: retire "Mully Box" naming and old Reserve prices
    // ($125 / $94.99 per quarter, "$400+ saved", "starts free"). Pricing
    // links to /subscription instead of being hard-coded.
    // 2026-12-04 GEO refresh: competitor facts re-checked on each live site
    // and cited; stale competitor prices and the old BBB grade removed.
    // Mully copy uses only facts that agree across live pages (no cancel
    // terms, no picks preview, no shipping speed).
    {
      kind: "replace",
      heading: "Mully Reserve",
      paragraphs: [
        "Mully Reserve is structured differently from the other four. It is a styling subscription, not a blind box. You take a short style quiz on fit, sizing and the brands you already wear, and a Mully stylist builds a quarterly edit of 4 to 6 pieces from 20+ premium brands, including Greyson, Rhone, Quiet Golf, Field Day and Penfold. Fit confirmed before anything ships. Current plan pricing lives on the [Mully Reserve page](/subscription).",
        "The core value proposition is curation, not randomness. Members are not receiving clearance inventory from brands that need to move product. Every piece is chosen for your fit and the way you play, and Reserve includes free size exchanges if a fit misses. This is the closest model to what Huckberry built in outdoor lifestyle: taste-forward curation from a curated set of brands. Best for: the golfer who cares about brand quality and wants to spend on gear he would have bought anyway, just less of it.",
      ],
    },
    {
      kind: "replace",
      heading: "Random Golf Club",
      paragraphs: [
        "Random Golf Club is a golf community first. [Its site](https://randomgolfclub.com/) is built around trips, matches and events, where you turn up on your own, with any handicap, and leave with a crew. That is the product, and RGC does it well.",
        "The merchandise side is the [Member Box](https://shop.randomgolfclub.com/products/member-box): a bag tag engraved with your name and member number, a felt tee bag, tees, a stamped ball marker and the Membership magazine. It is a welcome kit, not a recurring apparel or gear shipment. If you want to upgrade your Greyson collection, look elsewhere. Best for: golfers who want community and golf trips more than gear.",
      ],
    },
    {
      kind: "replace",
      heading: "ShortPar4",
      paragraphs: [
        "ShortPar4 is the most widely known monthly golf apparel subscription. You take a style quiz, and its Style Caddies hand-pick apparel and accessories for each monthly delivery, with brands like Greyson, Straight Down and Johnny O named on [its site](https://www.shortpar4.com/). Members also get The Vault, a members' shop with brands like Callaway, Nike and TaylorMade.",
        "Two things to know before you sign up. Billing is monthly, and its [1-month gift card](https://shortpar4.com/products/short-par-4-gift-card-1-month) covers only the first month: normal monthly billing begins with month 2. And read its [Better Business Bureau profile](https://www.bbb.org/us/fl/bradenton/profile/online-retailer/short-par-4-llc-0653-90271969) before you commit. Best for: golfers who want a new delivery every month and like the big athletic brands mixed in.",
      ],
    },
    {
      kind: "replace",
      heading: "Stitch Golf",
      paragraphs: [
        "Stitch Golf is a bag and apparel brand, and it does not sell a subscription. The closest product is its [Mystery Bag](https://stitchgolf.com/products/mystery-bag-polos): 3 polos in your selected size, from previous lines, sold as final sale, so it cannot be returned or exchanged.",
        "Stitch is worth knowing as a brand for bags and accessories, and the aesthetic is clean. But the Mystery Bag is a way to buy past-season stock in one order, not a curation service. Best for: golfers who already like Stitch and want past-season polos in their size.",
      ],
    },
    {
      kind: "replace",
      heading: "Golfer's Box (Inside the Leather)",
      paragraphs: [
        "Inside the Leather sells three tiered boxes, the Par Box, Gimme Box and Eagle Box, on monthly or quarterly plans or 3, 6 or 12-month prepaid plans, according to [its site](https://insidetheleathergolf.com/). You give your shirt, pant and hat sizes. Each tier adds more items, from polos and quarter-zips to on-course tools and gloves, and the Eagle Box adds tech like rangefinders and speakers.",
        "The appeal is breadth: a training aid, a hat and a polo can land in the same box. The limitation is also breadth. When a box is trying to be everything, it rarely excels at any single category, and the site does not name the brands it carries. Best for: golfers who enjoy the surprise element and want a mix of gear and gadgets rather than a purely apparel-focused membership.",
        "The honest summary: if brand quality is the deciding factor, Mully Reserve is not close competition for the others on this list: it is a different category. Golfers who want a stylist-picked edit from brands like Greyson, Rhone and Quiet Golf, fitted to their size, have one clear option.",
      ],
    },
    {
      kind: "section",
      after: "Golfer's Box (Inside the Leather)",
      section: {
        heading: "The Golf Mystery Box, Explained",
        paragraphs: [
          "A golf mystery box ships a surprise assortment of apparel and gear chosen with nothing more than your size. The reveal is the fun part. The catch is the hit rate: a polo in a color you would never pick still counts toward the box value, and past-season stock is how most mystery boxes keep that number high.",
          "Mully Reserve runs the other way. It is quarterly: one curated shipment each season. A stylist picks every piece after a short style quiz on fit, sizing and the brands you already wear. Fit confirmed before anything ships. The surprise is the brand you had not tried yet, not whether the polo fits.",
          "Current plan pricing lives on the [Mully Reserve page](/subscription).",
          // s10: gift guide link.
          "Buying for a golfer instead of yourself? Our [golf gifts for men](/shop/gifts) are picked by Mully and sorted by price.",
          // Gift a Season: subscription-gift intent.
          "Want to give Reserve itself? [Gift a Season](/lp/gift-season) is a one-time prepaid golf gift subscription: 1, 2 or 4 seasons in his sizes, and it never renews.",
        ],
      },
    },
  ],
  // s10: gift guide links in the polo, layering and belt posts.
  "best-golf-polos-2026-quiet-golf-rhone": [
    {
      kind: "append",
      heading: "The Reserve ranking: the three-piece polo lineup I would buy",
      paragraphs: ["Polos are a summer gift. For December, our [golf gifts for men](/shop/gifts) lean on long sleeve polos, vests and quarter zips."],
    },
  ],
  "golf-quarter-zip-vs-hoodie": [
    {
      kind: "append",
      heading: "When a quarter zip is the right answer",
      paragraphs: ["A quarter zip is also one of the safest gifts for a golfer, and our [golf gifts for men](/shop/gifts) carry them from Rhone, Olydoe and Sloat."],
    },
    // 2026-11-11: category page link (collection SEO).
    {
      kind: "append",
      heading: "When a quarter zip is the right answer",
      paragraphs: ["Every quarter-zip and half-zip we carry, with in-stock sizes first, is on one page: [golf quarter-zips for men](/shop/quarter-zips)."],
    },
  ],
  // 2026-11-11: category page links (collection SEO).
  "golf-capsule-wardrobe-12-essential-pieces": [
    {
      kind: "append",
      heading: "The Outer Layer: Quarter-Zip and Vest",
      paragraphs: ["Shop the layer from what is in stock now: [golf vests for men](/shop/vests) in down, quilted and merino, and [golf quarter-zips](/shop/quarter-zips) from Rhone, Olydoe and Technically Golf."],
    },
  ],
  "major-week-layering-system-golf-2026": [
    {
      kind: "append",
      heading: "Layer 2: the mid layer that actually swings",
      paragraphs: ["For the mid layer, start with [golf quarter-zips](/shop/quarter-zips). For core warmth without sleeves, add one of our [golf vests](/shop/vests)."],
    },
  ],
  "best-golf-belt-2026-braided-leather-stretch": [
    {
      kind: "append",
      heading: "How to choose the right belt: sizing, buckle, and materials",
      paragraphs: ["A braided stretch belt is also one of the easier [golf gifts under $100](/shop/gifts/under-100), since the weave forgives a guess on his size."],
    },
  ],
  // s06: internal link from the dress code post to the restored hat guide.
  "what-to-wear-private-golf-club-dress-code": [
    {
      kind: "append",
      heading: "On the Golf Course",
      paragraphs: [
        "Hats get their own guide: [Choosing the Perfect Golf Hat](/blogs/news/choosing-the-perfect-golf-hat-tips-for-comfort-and-performance).",
      ],
    },
  ],
};

/**
 * Code-level additions to restored archive posts (/blogs/news/<handle>),
 * whose body is Shopify HTML. Each paragraph renders after the body and
 * supports the same [label](/internal-path) syntax.
 */
export const ARCHIVE_ADDENDA: Record<string, string[]> = {
  // s10: gift guide links.
  "the-fix-heres-how-to-finally-stop-hitting-the-ball-off-the-hosel": [
    "For the golfer on your list who is grinding through this at the range, our [golf gifts under $100](/shop/gifts/under-100) include a Penfold shag bag with room for a hundred practice balls.",
  ],
  "golf-outing-ideas-35-formats-themes-contests-and-extras-with-a-planning-checklist": [
    "Need prizes for the contests? Our [golf gifts under $100](/shop/gifts/under-100) cover tour towels, hats and bag organizers.",
  ],
};

export const BLOG_POST_OVERRIDES: Record<string, BlogPostOverride> = {
  // 2026-12 money pages: the end panel is the one next step, so the
  // closings drop the mymully.com/onboarding pitch.
  "greyson-vs-peter-millar-golf-comparison": {
    closing: "Two brands, two philosophies, one honest answer: the better choice depends on where you are going after you finish the round.",
  },
  "best-golf-polos-2026-quiet-golf-rhone": {
    closing: "Build a two polo rotation and let fabric do the work.",
  },
  "best-golf-subscription-boxes-2026-compared": {
    // 2026-12-04 GEO refresh: quotable direct answer, comparison table, FAQ.
    excerpt: "Mully Reserve, ShortPar4, Inside the Leather, Random Golf Club and Stitch Golf compared on model, cadence, brands and who each one is best for.",
    intro: "The best golf subscription box depends on what you want delivered. Mully Reserve is best for golfers who want stylist-picked apparel from 20+ premium brands, fitted to them, in one curated shipment each season. ShortPar4 is best for golfers who want a new apparel delivery every month. Inside the Leather is best for a tiered mix of apparel, accessories and on-course gear. Random Golf Club is best for golfers who want community and golf trips more than gear. Stitch Golf is best for Stitch fans who want past-season polos in one order, since it sells no subscription. Here is what each of these five actually delivers.",
    highlights: [
      "Model, cadence, brands and best fit for all five, side by side in one table",
      "Which services are true subscriptions, and which are one-time bags or communities",
      "Mully Reserve's specific differentiator: a stylist-picked edit from 20+ premium brands, not mass-market closeouts",
    ],
    closing: "The subscription box you choose should reflect what you actually value: community, brand quality, variety, or price. If stylist-picked, multi-brand curation matters to you, Mully Reserve is the answer. Take the style quiz at mymully.com/subscription.",
    dateModified: "2026-12-04",
    comparison: {
      caption: "The 5 golf subscription services at a glance",
      rows: [
        {
          service: "[Mully Reserve](/subscription)",
          model: "Styling subscription. A Mully stylist picks every piece after a short style quiz. Fit confirmed before anything ships.",
          cadence: "Quarterly: one curated shipment each season",
          brands: "20+ premium brands, including Greyson, Rhone, Quiet Golf, Field Day and Penfold",
          bestFor: "Golfers who want better brands picked to their fit",
        },
        {
          service: "[ShortPar4](https://www.shortpar4.com/)",
          model: "Apparel subscription. Style quiz, then a Style Caddie hand-picks each delivery.",
          cadence: "Monthly",
          brands: "Greyson, Straight Down, Johnny O and others",
          bestFor: "Golfers who want a new delivery every month",
        },
        {
          service: "[Inside the Leather](https://insidetheleathergolf.com/)",
          model: "Tiered gear and apparel box (Par, Gimme, Eagle) built from your sizes",
          cadence: "Monthly or quarterly, or 3, 6 or 12-month prepaid",
          brands: "Not named on its site",
          bestFor: "A mix of apparel, accessories and on-course gear",
        },
        {
          service: "[Random Golf Club](https://randomgolfclub.com/)",
          model: "Golf community with trips and events, plus a one-off Member Box welcome kit",
          cadence: "No recurring shipment listed",
          brands: "RGC's own goods",
          bestFor: "Community and golf trips over gear",
        },
        {
          service: "[Stitch Golf](https://stitchgolf.com/products/mystery-bag-polos)",
          model: "No subscription. Mystery Bag of 3 polos from previous lines, final sale.",
          cadence: "Buy when you want it",
          brands: "Stitch only",
          bestFor: "Stitch fans stocking up on past-season polos",
        },
      ],
      note: "Competitor details come from each service's own site, checked December 4, 2026. For current Mully Reserve pricing, see the [Mully Reserve page](/subscription).",
    },
    faq: {
      heading: "Golf subscription box FAQ",
      items: [
        {
          q: "What is the best golf subscription box?",
          a: "It depends on what you want delivered. For stylist-picked apparel from premium brands, fitted to you, Mully Reserve is the pick, with one curated shipment each season. For a new delivery every month, ShortPar4. For a mix of gear and gadgets, Inside the Leather. For community and golf trips, Random Golf Club.",
        },
        {
          q: "What is the best golf gift subscription?",
          a: "One that does not renew on his card. [Gift a Season](/lp/gift-season) is a one-time prepaid gift of Mully Reserve for 1, 2 or 4 seasons. You pick his usual sizes, he can update them before each season, and it never renews. By comparison, ShortPar4's [1-month gift card](https://shortpar4.com/products/short-par-4-gift-card-1-month) covers the first month, and normal monthly billing begins with month 2.",
        },
        {
          q: "How often does Mully Reserve ship?",
          a: "Quarterly. Mully Reserve is one curated shipment each season, four times a year. Fit confirmed before anything ships.",
        },
        {
          q: "How much does Mully Reserve cost?",
          a: "Current plan pricing is on the [Mully Reserve page](/subscription).",
        },
        {
          q: "Is a golf mystery box worth it?",
          a: "If you like the surprise, it can be. A mystery box is chosen with little more than your size, and past-season stock is common: Stitch Golf's [Mystery Bag](https://stitchgolf.com/products/mystery-bag-polos) is 3 polos from previous lines, sold as final sale. If fit and brand matter more than the surprise, a stylist-picked service like Mully Reserve is the better bet.",
        },
      ],
    },
  },
  // Stored closing claimed "average members saving $400+ annually" (unverified money
  // claim) and Reserve pricing, and pointed at plain-text mymully.com/onboarding.
  "best-golf-pants-2026-rhone-commuter": {
    closing: "If you want one pair of pants that covers most rounds, most trips, and most off-course days, start with Rhone and get the fit right. If you would rather have a Mully stylist pick the pants and the rest of the outfit, see how [Mully Reserve](/subscription) works: one curated shipment each season.",
  },
};

export function applyAddenda(slug: string, sections: BlogSection[]): BlogSection[] {
  const adds = BLOG_ADDENDA[slug];
  if (!adds?.length) return sections;
  let out = sections.map((s) => ({ ...s, paragraphs: [...s.paragraphs] }));
  for (const a of adds) {
    if (a.kind === "append") {
      const target = out.find((s) => s.heading === a.heading);
      if (target) target.paragraphs.push(...a.paragraphs);
    } else if (a.kind === "replace") {
      const target = out.find((s) => s.heading === a.heading);
      if (target) target.paragraphs = [...a.paragraphs];
    } else {
      const i = a.after === null ? -1 : out.findIndex((s) => s.heading === a.after);
      if (i === -1) out = [...out, a.section];
      else out = [...out.slice(0, i + 1), a.section, ...out.slice(i + 1)];
    }
  }
  return out;
}
