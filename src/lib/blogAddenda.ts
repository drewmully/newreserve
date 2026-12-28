/**
 * Code-level additions to Supabase Journal posts (SEO tasks s06, s07, s09).
 * Kept in the repo so every change is a reviewable, revertible PR and the
 * live blog_posts rows stay untouched.
 *
 * Paragraph text supports one inline syntax: [label](/internal-path).
 * Only same-site paths starting with "/" become links.
 */
import type { BlogFaq, BlogSection } from "@/app/blog/posts";
import { isPastGiftOrderBy, isPostCutoffGiftWindow } from "@/lib/giftGuideDates";

export type BlogAddendum =
  /** Append paragraphs to the end of an existing section, matched by heading. */
  | { kind: "append"; heading: string; paragraphs: string[] }
  /** Insert a new section after an existing heading (or at the end if null). */
  | { kind: "section"; after: string | null; section: BlogSection }
  /** Replace every paragraph of an existing section, matched by heading. */
  | { kind: "replace"; heading: string; paragraphs: string[] }
  /** Insert paragraphs at the start of an existing section, matched by heading. */
  | { kind: "prepend"; heading: string; paragraphs: string[] }
  /** Append Q&As to an existing section's FAQ (also emitted as FAQPage JSON-LD). */
  | { kind: "faq"; heading: string; items: BlogFaq[] };

/**
 * Swap one exact phrase inside a section's paragraphs (live row text stays
 * as is otherwise). `to: ""` removes it; a no-op when the phrase is absent.
 */
export type BlogRewrite = { kind: "rewrite"; heading: string; from: string; to: string };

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
  /** Hero image (also og:image and Article JSON-LD image) and its alt text. */
  image?: string;
  imageAlt?: string;
  intro?: string;
  highlights?: string[];
  closing?: string;
  /** ISO date of the last substantive code-level edit (Article dateModified). */
  dateModified?: string;
  /** Rendered after the intro and highlights. */
  comparison?: BlogComparison;
  /** Rendered after the last section, before the closing. */
  faq?: { heading: string; items: BlogFaqItem[] };
  /**
   * Short, quotable direct answer rendered right after the intro, before the
   * highlights and comparison table. Plain sentences (no links) so answer
   * engines can lift it whole.
   */
  answer?: { heading: string; paragraphs: string[] };
  /** One line of internal links rendered after the closing (s40). */
  endLinks?: string;
}

export const BLOG_ADDENDA: Record<string, BlogAddendum[]> = {
  // 2026-12: give "golf stocking stuffers" a link from the last-minute gift post.
  "last-minute-golf-gifts": [
    {
      kind: "append",
      heading: "Fast picks from the gift guide",
      paragraphs: ["Need something small that needs no size? Start with the [golf stocking stuffers](/shop/gifts/under-100#stocking-stuffers) in our gifts under $100."],
    },
    // 2026-12-14: last-minute path (#506 gift note). Claims match /lp/gift-season:
    // the note is emailed on the date the buyer picks; stylist picks for fit,
    // free size exchanges (CRO wording, #510). No delivery or shipping timing.
    {
      kind: "faq",
      heading: "Last-minute golf gift questions",
      items: [
        {
          question: "Can I still give Mully Reserve if Christmas is tomorrow?",
          answer: "Yes. Order Gift a Season and choose 'Email them a gift note' with the date you want. We email them a note that day. A Mully stylist picks for his fit, and size exchanges are free.",
        },
      ],
    },
  ],
  // s09: answer "brands like peter millar" in the Greyson vs. Peter Millar post.
  // Every brand below is carried in the Mully Shop; copy is drawn from each PDP.
  "greyson-vs-peter-millar-golf-comparison": [
    // 2026-12: no hard-coded prices.
    {
      kind: "replace",
      heading: "Specific Models Worth Knowing",
      paragraphs: [
        "The Greyson Yulin polo is the brand's bread and butter: a clean, performance-jersey polo in solid colors with a subtle wolf-head logo on the chest. It fits athletic, with a slightly longer hem designed to stay tucked. The collar is structured and holds its shape, which matters if you are the type who actually cares whether your collar looks good on hole 14. The fabric is legitimately performance-grade. It does not cling, does not stink, and survives aggressive washing. The tradeoff is that the fit runs generous through the torso, so if you are slight through the chest, it may look boxy at smaller sizes.",
        "The Peter Millar Hales Performance polo is a different kind of shirt. It is made from a smooth performance jersey that looks closer to a dress shirt than a golf polo, which is exactly the point. The Summer Comfort line sits in classic fit, easy for a range of body types, while the Crown Crafted collection runs tailored for a trimmer, more modern silhouette. If you play at a club where tucked shirts are expected in the dining room, Peter Millar transitions without any mental gymnastics. The Hales, in particular, reads as almost business-casual from twenty feet away.",
      ],
    },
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
    // s43: the opener gives /subscription a descriptive anchor and drops
    // the contrast line.
    // Mully copy uses only facts that agree across live pages (no cancel
    // terms, no picks preview, no shipping speed).
    {
      kind: "replace",
      heading: "Mully Reserve",
      paragraphs: [
        "Mully Reserve is a [quarterly golf clothing subscription](/subscription), and it works differently from the other four. You take a short style quiz on fit, sizing and the brands you already wear, and a Mully stylist builds a quarterly edit of 4 to 6 pieces from premium brands like Rhone, Olydoe, Duck Head and Quiet Golf. Fit confirmed before anything ships. Current plan pricing lives on the [Mully Reserve page](/subscription).",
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
        "The honest summary: if brand quality is the deciding factor, Mully Reserve is not close competition for the others on this list: it is a different category. Golfers who want a stylist-picked edit from brands like Rhone, Olydoe, Duck Head and Quiet Golf, fitted to their size, have one clear option.",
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
    // 2026-12: seed the wear guides.
    {
      kind: "append",
      heading: "When a quarter zip is the right answer",
      paragraphs: ["How much layer you need depends on the morning: see what to wear golfing in [50 degrees](/guides/what-to-wear/golf-in-50-degrees) and [55 degrees](/guides/what-to-wear/golf-in-55-degrees)."],
    },
    {
      kind: "append",
      heading: "When a golf hoodie is the better pick",
      paragraphs: ["Check the club first. [Pasatiempo](/guides/dress-code/pasatiempo) permits golf brand hoodies, and our [golf dress code guides](/guides/dress-code) quote each club's own rules."],
    },
    // 2026-12: drops unverified savings and Reserve pricing claims.
    {
      kind: "replace",
      heading: "The Reserve answer: own one of each (and keep the rest tight)",
      paragraphs: [
        "If you play more than twice a month, the right move is owning one quarter zip and one hoodie, in weights you actually use. That two-piece kit covers almost every spring and fall round. It also keeps you from buying five mediocre layers that all do the same thing.",
        "Here is the simple pairing that works for most golfers. Choose a quarter zip that feels clean enough to wear anywhere, like the Rhone Founders Golf Quarter Zip or the Rhone Heritage Midweight Quarter Zip, depending on how cold your mornings are. Then choose a hoodie that feels technical and intentional, like the Field Day Palmer Performance Hoodie for style-forward rounds or the Field Day Ricketts Repel Hoodie when weather is a factor.",
        "Finish the kit with details that make you look put together without trying. The Will Leather Goods Braided Leather Stretch Woven Belt does that job because it adds subtle character to any golf fit. And if you are traveling, the Penfold Heritage Shoe Bag II is exactly the kind of piece you keep for a decade. It is made from British Millerain Tekwax canvas with a full-grain leather base, and Mully picked it for the golfer who pays attention to details.",
        "Mully Reserve takes the guessing out of it: a Mully stylist picks the pieces worth owning, one curated shipment each season.",
      ],
    },
  ],
  // 2026-11-11: category page links (collection SEO).
  "golf-capsule-wardrobe-12-essential-pieces": [
    // 2026-12: no hard-coded prices.
    {
      kind: "replace",
      heading: "The Three Polos",
      paragraphs: [
        "Polo 1: Greyson Apache or Yulin in a solid color. This is your performance polo for serious rounds and hot weather. The polyester-spandex construction wicks well, stretches well, and does not fade after a summer of washing. Buy it in white, navy, or charcoal. Stay away from the louder graphic prints unless you are certain about them. The solids hold up in any context.",
        "Polo 2: Peter Millar Summer Comfort polo. The Summer Comfort line in smooth jersey is the most versatile golf polo made. It reads premium without reading golf-specific, which means it goes from the course to dinner without requiring a costume change. Classic fit, excellent drape, holds its collar. Buy it in a neutral: white, pale blue, or navy.",
        "Polo 3: Holderness & Bourne Maxwell. The Maxwell is a polyester-blend polo with a tailored fit designed for the athletic build. If the first two polos are for performance and versatility, the Maxwell is for the golfer who wants to look genuinely sharp on the course. It has a trimmer cut through the torso and chest than either Greyson or Peter Millar's standard lines. Buy it in a color you would not buy the other two in: a dusty sage, a deep burgundy, a warm camel.",
      ],
    },
    // 2026-12: no hard-coded prices.
    {
      kind: "replace",
      heading: "Two Shorts and Two Pants",
      paragraphs: [
        "Shorts 1: Rhone Commuter Short. Rhone's Flex-Knit fabric gives four-way stretch with a look that is cleaner than most athletic shorts on a golf course. They do not look technical. They look tailored, which matters at clubs where shorts standards are enforced. Inseam hits at 9 inches, long enough for any club's policy.",
        "Shorts 2: Greyson Montauk Short. If the Rhone is the utilitarian choice, the Montauk is the style choice. Slightly more tailored through the thigh, made from the same performance fabric as Greyson's polo line. The two look like they were designed to go together because they were. Buy a color that works with all three of your polos.",
        "Pants 1: Rhone Commuter Pant in slim. This is the year-round golf pant. The Flex-Knit construction is wrinkle-resistant, four-way stretch, and lightweight. It does not look like athletic wear on a golf course. It looks like well-fitting trousers. The 9-inch rise works tucked or untucked. Buy it in navy or charcoal.",
        "Pants 2: Peter Millar Crown Sport Stretch 5-Pocket. The 5-pocket silhouette in a stretch fabric is the casual round pant: for public courses, practice days, and any time you want something that transitions naturally to the rest of your day. Peter Millar's stretch twill has excellent drape and holds its shape wash after wash.",
      ],
    },
    // 2026-12: no hard-coded prices.
    {
      kind: "replace",
      heading: "The Outer Layer: Quarter-Zip and Vest",
      paragraphs: [
        "Quarter-zip: Peter Millar Hyperlight Fleece Quarter-Zip. The best quarter-zip for golf is one that does not restrict your backswing. The Hyperlight Fleece is made from an ultra-thin fleece that provides real warmth without adding bulk at the shoulder. It sits close to the body and looks clean over any of the three polos above. Buy it in navy or black.",
        "Vest: Greyson Wolf Quarter-Zip Vest. A good vest solves the shoulder restriction problem entirely. Greyson's vest construction gives warmth through the core without any restriction through the arms or shoulders, so you can make a full swing comfortably. The quarter-zip version looks more polished than a full-zip on the course. Buy it in a neutral that layers over all three polos.",
      ],
    },
    {
      kind: "append",
      heading: "The Outer Layer: Quarter-Zip and Vest",
      paragraphs: ["Shop the layer from what is in stock now: [golf vests for men](/shop/vests) in down, quilted and merino, and [golf quarter-zips](/shop/quarter-zips) from Rhone, Olydoe and Technically Golf."],
    },
    // 2026-12: drops unverified savings and Reserve pricing claims.
    {
      kind: "replace",
      heading: "The Finishing Pieces: Belt, Hat, and Rain Jacket",
      paragraphs: [
        "Belt: Cuater or Vessel woven golf belt. A woven belt stretches with your swing in a way that a leather belt does not. More important: it looks premium without the stiffness of a dress belt. Buy it in tan, navy, or black. A reversible option doubles its utility.",
        "Hat: Quiet Golf Sunday Snapback or Ahead Classic Tour Hat. The hat is the most visible piece of gear you own on the course. Quiet Golf's Sunday model is clean, well-constructed, and signals taste without announcing it loudly. The Ahead Classic Tour Hat is the best choice for a club where the logo-minimal look is expected: structured, cotton, classic fit.",
        "Rain Jacket: Galvin Green Gore-Tex Paclite or FootJoy HydroLite. One jacket that actually keeps you dry. Most golfers under-invest here and spend wet rounds wishing they had not. Galvin Green's Paclite Gore-Tex is the benchmark: fully waterproof, packable, and quiet enough that it does not amplify every arm movement. FootJoy's HydroLite is slightly more affordable and performs excellently in rain up to two hours. Either of these will outlast five cheaper alternatives.",
      ],
    },
  ],
  "major-week-layering-system-golf-2026": [
    {
      kind: "append",
      heading: "Layer 2: the mid layer that actually swings",
      paragraphs: ["For the mid layer, start with [golf quarter-zips](/shop/quarter-zips). For core warmth without sleeves, add one of our [golf vests](/shop/vests)."],
    },
    // 2026-12: seed the weather wear guides.
    {
      kind: "append",
      heading: "Layer 2: the mid layer that actually swings",
      paragraphs: ["The same system by temperature: what to wear golfing in [40 degrees](/guides/what-to-wear/golf-in-40-degrees), [50 degrees](/guides/what-to-wear/golf-in-50-degrees) and [55 degrees](/guides/what-to-wear/golf-in-55-degrees)."],
    },
    {
      kind: "append",
      heading: "Layer 3: wind and rain insurance that lives in your bag",
      paragraphs: ["For a full round in bad weather, see what to wear golfing [in the rain](/guides/what-to-wear/golf-in-the-rain) and [in the wind](/guides/what-to-wear/golf-in-the-wind)."],
    },
  ],
  "best-golf-belt-2026-braided-leather-stretch": [
    {
      kind: "append",
      heading: "How to choose the right belt: sizing, buckle, and materials",
      paragraphs: ["A braided stretch belt is also one of the easier [golf gifts under $100](/shop/gifts/under-100), since the weave forgives a guess on his size."],
    },
  ],
  // 2026-12: seed the weather wear guides from the spring post.
  "what-to-wear-golfing-in-spring": [
    // s40 CRO follow-up: the stored Reserve line gave a brand count and named
    // a brand that is not in the live Reserve assortment. Brands kept are
    // live on /subscription (Rhone, Olydoe, Duck Head, Quiet Golf, Field
    // Day Sporting Co.), checked 2026-12-21. Penfold dropped per CRO: it is
    // only a shop shag bag, not a Reserve brand. The second paragraph is the stored text, unchanged.
    {
      kind: "replace",
      heading: "Let a stylist build the spring layers",
      paragraphs: [
        "If you'd rather not assemble the system piece by piece, [Mully Reserve](/subscription) is one curated shipment each season. You take a short style quiz on fit, sizing and the brands you already wear, and a Mully stylist picks 4 to 6 pieces from brands like Rhone, Olydoe, Duck Head, Quiet Golf and Field Day Sporting Co.",
        "Your sizing is confirmed before anything ships, and size exchanges are free.",
      ],
    },
    {
      kind: "append",
      heading: "Spring golf outfits by temperature",
      paragraphs: ["Each temperature has its own guide, with in-stock pieces: what to wear golfing in [45 degrees](/guides/what-to-wear/golf-in-45-degrees), [50 degrees](/guides/what-to-wear/golf-in-50-degrees) and [55 degrees](/guides/what-to-wear/golf-in-55-degrees)."],
    },
    {
      kind: "append",
      heading: "Wind, rain and the clubhouse",
      paragraphs: ["More on each: what to wear golfing [in the rain](/guides/what-to-wear/golf-in-the-rain) and [in the wind](/guides/what-to-wear/golf-in-the-wind), plus our [golf dress code guides](/guides/dress-code) for the clubhouse."],
    },
  ],
  // s06: internal link from the dress code post to the restored hat guide.
  "what-to-wear-private-golf-club-dress-code": [
    // 2026-12: no hard-coded prices.
    {
      kind: "replace",
      heading: "The Practice Facility",
      paragraphs: [
        "Practice facilities at private clubs enforce the same dress code as the course, with slightly more latitude. The range and short game area are not casual zones. Wearing a t-shirt to the range at a private club because you are just going to hit a bucket is the kind of mistake that marks you as someone unfamiliar with the culture.",
        "The practical implication: always arrive dressed as if you are playing, even if you are only practicing. A Greyson Yulin polo with Rhone Commuter Shorts is appropriate at any practice facility in the country. A clean quarter-zip layered over a polo for early morning range sessions works at every club. The Greyson Saisconset Quarter-Zip is a good choice here. It is performance-oriented, stretches well through the shoulders for a warm-up swing, and looks intentional rather than thrown on.",
      ],
    },
    {
      kind: "append",
      heading: "On the Golf Course",
      paragraphs: [
        "Hats get their own guide: [Choosing the Perfect Golf Hat](/blogs/news/choosing-the-perfect-golf-hat-tips-for-comfort-and-performance).",
      ],
    },
    // 2026-12: seed the wear guides (dress code hub and two resort codes).
    {
      kind: "append",
      heading: "On the Golf Course",
      paragraphs: [
        "Resort courses post their rules. We quote them word for word, with the date we checked, in our [golf dress code guides](/guides/dress-code), including [Pebble Beach](/guides/dress-code/pebble-beach) and [Pinehurst](/guides/dress-code/pinehurst).",
      ],
    },
    // 2026-12: drops unverified savings and Reserve pricing claims.
    {
      kind: "replace",
      heading: "The Bar and Post-Round",
      paragraphs: [
        "The 19th hole is where the dress code loosens slightly and the social dynamics get more interesting. At most clubs, post-round casual means clean golf attire is perfectly acceptable: you played the round, you are allowed to sit at the bar in what you wore. The expectation is that the clothes are clean and presentable, not that you have changed into something formal.",
        "Where guests miss is wearing visibly sweaty or disheveled gear from a hot round and sitting down without making an effort. The implicit standard is that you look like someone who respects the club, not someone who just crawled in from a public course on a humid afternoon. A quick change into a fresh polo is always the right call if your round was warm. Greyson's Yulin keeps well in a bag. It does not wrinkle the way cotton does, making it a good choice for the post-round shirt.",
        "One last note on the overall approach: private clubs do not exist to trip up their guests. The dress code is a shared agreement among members about the kind of environment they want to maintain. When you understand what that agreement is, it stops being a series of rules to navigate and starts being a framework that makes getting dressed for a round genuinely simple.",
      ],
    },
  ],
  "best-golf-shorts-2026": [
    // 2026-12: drops unverified savings and Reserve pricing claims.
    {
      kind: "replace",
      heading: "1. Rhone 9in Commuter Short, the default",
      paragraphs: [
        "If you buy one pair of golf shorts this year, make it the Rhone 9in Commuter Short. The fabric is a tailored four-way stretch that holds a press line but moves with a full swing, and it has zero of that synthetic sheen that cheaper performance shorts pick up on camera. The 9 inch inseam sits just above the knee on most guys, which is the safer cut for private clubs where the 7 inch can read a touch short. Clean back pockets, quiet hardware, and the kind of structure that lets you walk into the grill room after the round without changing.",
        "I wear these for rounds, for travel days, and for picking up the kids. Mully selected Rhone because the fit and fabric are consistently dialed across the entire line, and the Commuter shorts are the pieces I reach for most.",
      ],
    },
  ],
  "mully-pro-shop-may-2026-refresh": [
    // 2026-12: drops unverified savings and Reserve pricing claims.
    {
      kind: "replace",
      heading: "The pieces we passed on",
      paragraphs: [
        "Editorial transparency, since members ask: we looked hard at three other brands this cycle and passed. One had margins that did not work for the shop. One had a recent quality-control issue we wanted to see resolved before we put our name on it. One had a great product line and a logo placement we could not get past on the polo chest.",
        "The shop is built on the rule that we only carry what we would actually wear. Sometimes that means saying no to a brand that would sell well. The point of the membership is the curation, not the catalog size. That only works if every piece in the shop is one we genuinely back.",
      ],
    },
  ],
  "private-golf-club-membership-cost-2026": [
    // 2026-12: drops unverified savings and Reserve pricing claims.
    {
      kind: "replace",
      heading: "What Serious Golfers Are Doing Instead",
      paragraphs: [
        "The most pragmatic answer is a portfolio approach. A golfer who plays 30 to 50 rounds a year, prioritizes good conditions and premium gear, and values community with like-minded players has more options in 2026 than at any prior point. Semi-private clubs with limited membership offer access to well-maintained courses without the initiation ceiling. Reciprocal networks through hospitality programs and resort membership products extend range without the local commitment.",
        "The gear and access gap is closing from a different direction too. The brands that define private club culture: Greyson, Peter Millar, Rhone, Holderness & Bourne. These are accessible to any golfer willing to pay retail. Programs like Mully Reserve take a different route: a Mully stylist picks the pieces, one curated shipment each season, with no wait list, no assessment notice and no food minimum.",
      ],
    },
  ],
};

/**
 * Code-level additions to restored archive posts (/blogs/news/<handle>),
 * whose body is Shopify HTML. Each paragraph renders after the body and
 * supports the same [label](/internal-path) syntax.
 */
/**
 * s33: addenda applied only after the gift guide's Christmas order-by date
 * (isPastGiftOrderBy, giftGuideDates.ts), checked on every render (/blog/[slug]
 * is force-dynamic). They run after BLOG_ADDENDA. The "give it now" lead
 * stops after Christmas Day; the dated lines stay removed. No dates, no delivery
 * promise for the Reserve itself: the copy says only what checkout does (the
 * giver adds sizes and a gift message, and can opt in to "Email them a gift
 * note" (#506), which emails the recipient on the date they pick).
 */
export type GiftCutoffAddendum = (BlogAddendum | BlogRewrite) & {
  /** Only through Christmas Day (isPostCutoffGiftWindow); otherwise from the cutoff on. */
  throughChristmas?: boolean;
};

export const GIFT_CUTOFF_ADDENDA: Record<string, GiftCutoffAddendum[]> = {
  "last-minute-golf-gifts": [
    {
      kind: "prepend",
      throughChristmas: true,
      heading: "The gift that isn't one package",
      paragraphs: [
        "Past the Christmas shipping cutoff? [Gift a Season](/lp/gift-season) is the gift to give now. Add his sizes and a gift message when you order, then choose Email them a gift note and we email him on the day you pick.",
      ],
    },
    {
      kind: "rewrite",
      heading: "Fast picks from the gift guide",
      from: " Pieces marked Restocking may not arrive by Christmas, so skip those if timing matters. Check the order-by date at the top of the gift guide before you order a piece for under the tree.",
      to: "",
    },
  ],
};

export const ARCHIVE_ADDENDA: Record<string, string[]> = {
  // s10: gift guide links.
  "the-fix-heres-how-to-finally-stop-hitting-the-ball-off-the-hosel": [
    "For the golfer on your list who is grinding through this at the range, our [golf gifts under $100](/shop/gifts/under-100) include a Penfold shag bag with room for a hundred practice balls.",
  ],
  "golf-outing-ideas-35-formats-themes-contests-and-extras-with-a-planning-checklist": [
    "Need prizes for the contests? Our [golf gifts under $100](/shop/gifts/under-100) cover tour towels, hats and bag organizers.",
  ],
};

/**
 * Always-on phrase swaps in stored Supabase rows (insert-only), applied after
 * BLOG_ADDENDA. Each also rewrites matching FAQ answers in the section, so the
 * FAQPage JSON-LD follows. 2026-12-14 CRO gift copy standard: a gift can be a
 * single season, so never promise "update his sizes before each season"; say
 * "A Mully stylist picks for his fit, and size exchanges are free." instead.
 */
export const BLOG_REWRITES: Record<string, BlogRewrite[]> = {
  "last-minute-golf-gifts": [
    {
      kind: "rewrite",
      heading: "The gift that isn't one package",
      from: " He can update his sizes and address before each season, so a guess today isn't locked in.",
      to: " A Mully stylist picks for his fit, and size exchanges are free.",
    },
    {
      kind: "rewrite",
      heading: "How to guess his size",
      from: " With Gift a Season, sizing is even simpler: he can update his sizes before each season.",
      to: " With Gift a Season, a Mully stylist picks for his fit, and size exchanges are free too.",
    },
    {
      kind: "rewrite",
      heading: "Last-minute golf gift questions",
      from: " He can update his sizes before each season.",
      to: " A Mully stylist picks for his fit, and size exchanges are free.",
    },
  ],
  "gift-a-season-golf-gifts-augusta-thanksgiving-november-2026": [
    {
      kind: "rewrite",
      heading: "The gift that keeps showing up",
      from: " You choose his usual sizes when you order, and he can update them before each season after that.",
      to: " You choose his usual sizes when you order. A Mully stylist picks for his fit, and size exchanges are free.",
    },
  ],
};

export const BLOG_POST_OVERRIDES: Record<string, BlogPostOverride> = {
  // 2026-12-14 CRO gift copy standard: the stored second key point promised
  // size updates before each season. Points 1 and 3 kept verbatim.
  "last-minute-golf-gifts": {
    highlights: [
      "Gift a Season: 1, 2 or 4 seasons of Mully Reserve, paid once, never renews",
      "A Mully stylist picks for his fit, and size exchanges are free",
      "Fast picks from the gift guide, plus how to guess his size",
    ],
  },
  // 2026-12 money pages: the end panel is the one next step, so the
  // closings drop the mymully.com/onboarding pitch.
  "greyson-vs-peter-millar-golf-comparison": {
    // 2026-12: no hard-coded prices.
    intro: "The question comes up constantly: Greyson or Peter Millar? Both brands sit at the premium end of golf apparel. Both have devoted followings. But they are not doing the same thing, and wearing the wrong one to the wrong occasion is the kind of detail that separates a well-dressed golfer from someone who just spent money on clothes.",
    closing: "Two brands, two philosophies, one honest answer: the better choice depends on where you are going after you finish the round.",
  },
  // s40 (2026-12-23) spring pre-season refresh: a short answer by
  // temperature band with spring months, and month-by-month FAQ items (the
  // stored section FAQ keeps its 4; one FAQPage carries both). The money
  // page stays Mully Reserve (/subscription) via BLOG_COMMERCE intent.
  // Bands match the stored "Spring golf outfits by temperature" section.
  "what-to-wear-golfing-in-spring": {
    dateModified: "2026-12-23",
    // s40: links to /shop/vests and /shop/quarter-zips (first mention in the
    // short answer and the FAQ) and two restored archive posts, by title.
    endLinks: "More for the new season: [Choosing the Perfect Golf Hat: Tips for Comfort and Performance](/blogs/news/choosing-the-perfect-golf-hat-tips-for-comfort-and-performance) and [Golf Outing Ideas: 35 Formats, Themes, Contests, and Extras (With a Planning Checklist)](/blogs/news/golf-outing-ideas-35-formats-themes-contests-and-extras-with-a-planning-checklist).",
    answer: {
      heading: "The short answer",
      paragraphs: [
        "In the 40s (most March mornings): a long sleeve polo, a [quarter-zip](/shop/quarter-zips) and a [vest](/shop/vests) or light jacket, with pants.",
        "In the 50s (late March and April): two layers, a long sleeve polo under a vest or a short sleeve polo under a half zip, with pants.",
        "In the 60s (April and May): a polo and one light layer you take off at the turn. Pants for an early tee time, shorts for a dry afternoon.",
        "In the 70s and up (late May): a polo and shorts, with a light layer in the bag.",
        "The months shift with where you play, so dress for the forecast at your tee time.",
      ],
    },
    faq: {
      heading: "Spring golf by month",
      items: [
        {
          q: "What should I wear golfing in March?",
          a: "Plan for the 40s and 50s. Start in three layers (a long sleeve polo, a [quarter-zip](/shop/quarter-zips) and a [vest](/shop/vests) or light jacket) with pants, and expect to take one off as it warms up.",
        },
        {
          q: "What should I wear golfing in April?",
          a: "Two layers most days. A long sleeve polo under a vest, or a short sleeve polo under a half zip, with pants. Keep a [rain layer](/guides/what-to-wear/golf-in-the-rain) in the bag for showers.",
        },
        {
          q: "What should I wear golfing in May?",
          a: "A polo and one light layer. Start in a half zip or vest and take it off at the turn. Shorts work once it reaches the 70s, or in the 60s for a dry afternoon round.",
        },
        {
          q: "What should I wear golfing in 60 degree weather?",
          a: "A polo plus one light layer you can carry. Pants for an early tee time, shorts if it is afternoon and dry. More on cooler days in our [55 degree guide](/guides/what-to-wear/golf-in-55-degrees).",
        },
      ],
    },
  },
  "best-golf-polos-2026-quiet-golf-rhone": {
    closing: "Build a two polo rotation and let fabric do the work.",
  },
  "best-golf-subscription-boxes-2026-compared": {
    // 2026-12-04 GEO refresh: quotable direct answer, comparison table, FAQ.
    excerpt: "Mully Reserve, ShortPar4, Inside the Leather, Random Golf Club and Stitch Golf compared on model, cadence, brands and who each one is best for.",
    // s20 CRO review: the intro is one line so the answer box below is the
    // short answer (no repeated opener) and its CTA sits higher on phones.
    intro: "We compared five golf subscription services on model, cadence, brands and who each one is best for.",
    highlights: [
      "Model, cadence, brands and best fit for all five, side by side in one table",
      "Which services are true subscriptions, and which are one-time bags or communities",
      "Mully Reserve's specific differentiator: a stylist-picked edit from premium brands, not mass-market closeouts",
    ],
    closing: "The subscription box you choose should reflect what you actually value: community, brand quality, variety, or price. If stylist-picked, multi-brand curation matters to you, Mully Reserve is the answer. Take the style quiz at mymully.com/subscription.",
    // s39: worth-it FAQ item added (ships 2026-12-23).
    // s43: brand worth-it FAQ item and descriptive /subscription anchor
    // (ships 2026-12-30).
    dateModified: "2026-12-30",
    // s20 (2026-12): quotable answer box. Mully facts only (quarterly,
    // stylist-picked, premium brands, fit confirmed first, free size exchanges);
    // no prices, no cancel terms. Reserve is never called a box.
    answer: {
      heading: "The short answer",
      paragraphs: [
        "Our pick is Mully Reserve, our own quarterly styling service: a Mully stylist picks apparel and accessories for your fit from premium brands like Rhone, Olydoe, Duck Head and Quiet Golf, and nothing ships until your fit is confirmed. If a size misses, exchanges are free. If you want a new delivery every month, ShortPar4 is the better fit. Inside the Leather suits a tiered mix of apparel, accessories and on-course gear, Random Golf Club suits golfers who want community and golf trips more than gear, and Stitch Golf suits Stitch fans who want past-season polos in one order.",
      ],
    },
    comparison: {
      caption: "The 5 golf subscription services at a glance",
      rows: [
        {
          service: "[Mully Reserve](/subscription)",
          model: "Styling subscription. A Mully stylist picks every piece after a short style quiz. Fit confirmed before anything ships.",
          cadence: "Quarterly: one curated shipment each season",
          brands: "Premium brands like Rhone, Olydoe, Duck Head and Quiet Golf",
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
          a: "One that does not renew on his card. [Gift a Season](/lp/gift-season) is a one-time prepaid gift of Mully Reserve for 1, 2 or 4 seasons. You pick his usual sizes. A Mully stylist picks for his fit, size exchanges are free, and it never renews. By comparison, ShortPar4's [1-month gift card](https://shortpar4.com/products/short-par-4-gift-card-1-month) covers the first month, and normal monthly billing begins with month 2.",
        },
        {
          q: "How often does Mully Reserve ship?",
          a: "Quarterly. Mully Reserve is one curated shipment each season, four times a year. Fit confirmed before anything ships.",
        },
        {
          q: "How much does Mully Reserve cost?",
          a: "Current plan pricing is on the [Mully Reserve page](/subscription).",
        },
        // s39 GEO: answers "is a golf clothing subscription worth it" with
        // facts from /subscription and this post only (quarterly, stylist
        // picks for your fit, fit confirmed first, free size exchanges,
        // ShortPar4 monthly, the shop needs no subscription). No prices,
        // no ship speeds, no cancel terms.
        {
          q: "Is a golf clothing subscription worth it?",
          a: "It is worth it if you want someone else to handle your golf wardrobe and you care more about fit and brand than surprise. Mully Reserve is a quarterly golf clothing subscription: a Mully stylist picks for your fit after a short style quiz, your fit is confirmed before anything ships, and size exchanges are free. Skip it if you would rather choose every piece yourself or want a new delivery every month, which is what ShortPar4 does. If you like to pick your own, the [Mully shop](/shop) needs no subscription.",
        },
        // s43 GEO: answers "is mully worth it" with facts live on
        // /subscription (quiz, stylist, 4 to 6 pieces each quarter, named
        // brands, fit confirmed first, free size exchanges). No prices, no
        // ship speeds; Reserve is never called a box.
        {
          q: "Is Mully Reserve worth it?",
          a: "Mully Reserve is worth it if you want a stylist to handle your golf wardrobe. After a short style quiz, a Mully stylist picks 4 to 6 pieces each quarter from brands like Rhone, Olydoe, Duck Head and Quiet Golf. Your fit is confirmed before anything ships, and size exchanges are free. Current plan pricing is on the [Mully Reserve page](/subscription).",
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
  // 2026-12: closings drop the unverified $400+ savings, Reserve pricing and
  // "starts free" claims, and link Mully Reserve to /subscription instead of
  // plain-text mymully.com/onboarding.
  "best-golf-belt-2026-braided-leather-stretch": {
    closing: "A good belt disappears during the swing and shows up in the details after the round. If you want that level of curation in the rest of your kit, see how [Mully Reserve](/subscription) works.",
  },
  "best-golf-rain-gear-for-spring-2026": {
    closing: "Spring weather rewards the golfer who plans ahead, and the right rain kit turns a questionable forecast into a non-issue. If you like gear that is curated with taste, not just stocked, see how [Mully Reserve](/subscription) works.",
  },
  "best-golf-rain-jacket-forresters-rainshedder-guide": {
    closing: "Rain gear is not a luxury purchase. It is the difference between a ruined round and four hours of good golf. If you want a Mully stylist to build the rest of your kit around it, see how [Mully Reserve](/subscription) works.",
  },
  "best-golf-shorts-2026": {
    closing: "Golf shorts are one of the easiest places to upgrade your game-day wardrobe without overthinking it. Get the fit right, get the fabric right, and the rest sorts itself out. If you want a Mully stylist to handle the rest of the outfit, see how [Mully Reserve](/subscription) works.",
  },
  "best-golf-windbreaker-forresters-windblocker-2026": {
    closing: "Buy the wind layer you will actually carry, and spring golf gets easier overnight. If you want a Mully stylist to pick the layers for you, see how [Mully Reserve](/subscription) works.",
  },
  "golf-capsule-wardrobe-12-essential-pieces": {
    closing: "Twelve pieces, bought right, and you will never open your golf bag wondering what to wear. If you would rather have a Mully stylist build the capsule for you, see how [Mully Reserve](/subscription) works: one curated shipment each season.",
  },
  "golf-quarter-zip-vs-hoodie": {
    closing: "Build the right two-layer system once, then stop thinking about it: quarter zip for performance, hoodie for comfort, and a couple of detail pieces that carry the whole look. If you want the Reserve version of that kit, see how [Mully Reserve](/subscription) works.",
  },
  "golf-trip-carry-on-essentials-2026": {
    closing: "Pack once, pack tight, and walk past baggage claim. If you want the same edit picked for you by a Mully stylist, see how [Mully Reserve](/subscription) works.",
  },
  "major-week-layering-system-golf-2026": {
    closing: "Pack the system, not the whole closet, and your week of golf stays focused on shots, not weather. If you want more picks like this, see how [Mully Reserve](/subscription) works.",
  },
  "mully-pro-shop-may-2026-refresh": {
    closing: "The catalog is a living document. Pieces come in, pieces go out, and we tell you why every time. The new arrivals are tagged in the pro shop now. If you would rather have a Mully stylist pick for you, see how [Mully Reserve](/subscription) works.",
  },
  "pinehurst-golf-trip-packing-list-spring-2026": {
    closing: "Pack for weather swings, bring one serious rain layer, and keep your bag organized. If you want a Mully stylist to pick pieces like these for you, see how [Mully Reserve](/subscription) works.",
  },
  "private-golf-club-membership-cost-2026": {
    closing: "Private club membership is still the gold standard for some golfers. For many others, the math stopped making sense a few years ago. If what you want from the club is the wardrobe, see how [Mully Reserve](/subscription) works: one curated shipment each season, picked by a Mully stylist.",
  },
  "the-reserve-edit-golf-trip-packing-list-2026": {
    closing: "Three polos, two bottoms, one layer, and the right accessories. That's a golf trip. If you want a Mully stylist to pack the capsule for you, see how [Mully Reserve](/subscription) works.",
  },
  "what-to-wear-golf-tournament-spectator-men": {
    closing: "Dress like you might get invited inside, stay comfortable for the walk, and let the golf be the loudest thing in your day. If you like this kind of practical gear intel, see how [Mully Reserve](/subscription) works.",
  },
  "what-to-wear-private-golf-club-dress-code": {
    closing: "Know the four contexts, dress for each one, and the only thing you will be thinking about on the first tee is your swing. If you want a Mully stylist to pick pieces that pass the dress code test, see how [Mully Reserve](/subscription) works.",
  },
};

/**
 * s39: post titles whose year rolls over at a set time (ET). Applied to the
 * title, H1, og:title and Article headline at render time; the slug, URL and
 * canonical never change.
 */
export const TITLE_YEAR_ROLLOVER: Record<string, { from: string; to: string; at: string }> = {
  // 2027-01-01 00:00 ET.
  "best-golf-subscription-boxes-2026-compared": { from: "2026", to: "2027", at: "2027-01-01T05:00:00Z" },
};

export function postTitleFor(slug: string, title: string, now: Date = new Date()): string {
  const r = TITLE_YEAR_ROLLOVER[slug];
  if (!r || now.getTime() < Date.parse(r.at)) return title;
  return title.replaceAll(r.from, r.to);
}

export function applyAddenda(slug: string, sections: BlogSection[], now: Date = new Date()): BlogSection[] {
  const cutoff = isPastGiftOrderBy(now)
    ? (GIFT_CUTOFF_ADDENDA[slug] ?? []).filter((a) => !a.throughChristmas || isPostCutoffGiftWindow(now))
    : [];
  const adds: Array<BlogAddendum | BlogRewrite> = [...(BLOG_ADDENDA[slug] ?? []), ...(BLOG_REWRITES[slug] ?? []), ...cutoff];
  if (!adds.length) return sections;
  // Copy paragraphs and faq so no addendum mutates the cached post data.
  let out = sections.map((s) => ({ ...s, paragraphs: [...s.paragraphs], ...(s.faq ? { faq: [...s.faq] } : {}) }));
  for (const a of adds) {
    if (a.kind === "append") {
      const target = out.find((s) => s.heading === a.heading);
      if (target) target.paragraphs.push(...a.paragraphs);
    } else if (a.kind === "replace") {
      const target = out.find((s) => s.heading === a.heading);
      if (target) target.paragraphs = [...a.paragraphs];
    } else if (a.kind === "prepend") {
      const target = out.find((s) => s.heading === a.heading);
      if (target) target.paragraphs.unshift(...a.paragraphs);
    } else if (a.kind === "rewrite") {
      const target = out.find((s) => s.heading === a.heading);
      if (target) {
        target.paragraphs = target.paragraphs.map((p) => p.split(a.from).join(a.to)).filter((p) => p.trim());
        // Also the section's FAQ answers (and so its FAQPage JSON-LD).
        if (target.faq) target.faq = target.faq.map((f) => (f.answer.includes(a.from) ? { ...f, answer: f.answer.split(a.from).join(a.to) } : f));
      }
    } else if (a.kind === "faq") {
      const target = out.find((s) => s.heading === a.heading);
      if (target) target.faq = [...(target.faq ?? []), ...a.items];
    } else {
      // Copy the coded section so a later "append" never mutates BLOG_ADDENDA
      // (it would grow the shared constant on every server render).
      const section = { ...a.section, paragraphs: [...a.section.paragraphs] };
      const i = a.after === null ? -1 : out.findIndex((s) => s.heading === a.after);
      if (i === -1) out = [...out, section];
      else out = [...out.slice(0, i + 1), section, ...out.slice(i + 1)];
    }
  }
  return out;
}

