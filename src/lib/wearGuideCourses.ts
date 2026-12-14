/**
 * Course dress code pages (/guides/dress-code/[course]).
 *
 * Every rule comes from the club's own page, re-read on CHECKED and quoted
 * word for word in `sources`. Rows restate the club's wording and keep the
 * club's verb ("recommend" stays "recommended"). A course needs at least
 * MIN_SOURCED_RULES sourced rows to publish. Types live in wearGuides.ts.
 */
import type { OutfitSlot, RuleRow, SourceRef, WearGuide } from "@/lib/wearGuides";

const CHECKED = "2026-12-07";

const src = (id: string, url: string, label: string, quote: string): SourceRef => ({ id, url, label, quote, checkedOn: CHECKED });
const rule = (area: string, text: string, strength: string, sourceId: string): RuleRow => ({ area, rule: text, strength, sourceId });

const HUB = { label: "All golf dress code guides", href: "/guides/dress-code" };
const W = (slug: string, label: string) => ({ label, href: `/guides/what-to-wear/${slug}` });
const D = (slug: string, label: string) => ({ label, href: `/guides/dress-code/${slug}` });
const PRIVATE_CLUB = { label: "Private club? Read the unspoken rules", href: "/blog/what-to-wear-private-golf-club-dress-code" };
const TRIP_LIST = { label: "The Reserve Edit golf trip packing list", href: "/blog/the-reserve-edit-golf-trip-packing-list-2026" };
const SPECTATOR = { label: "Going as a spectator? What to wear", href: "/blog/what-to-wear-golf-tournament-spectator-men" };
const SHOP_QZ = { label: "Golf quarter-zips", href: "/shop/quarter-zips" };
const SHOP_VESTS = { label: "Golf vests", href: "/shop/vests" };

/** Climate fit for a course outfit. Drives slot mix and preferred products. */
type Climate = "cool" | "mild" | "warm";

interface OutfitPlan {
  climate: Climate;
  shirt: string;
  pants: string;
  layer?: string;
  outer?: string;
  /** Preferred handles per slot, in order. The rest of the type is the fallback, so a sell-out never hides the block. */
  prefer: { base: string[]; mid?: string[]; outer?: string[]; bottoms: string[] };
}

const INTRO: Record<Climate, string> = {
  cool: "Built for cool, breezy rounds: layers you add and shed. Every piece fits the club's published rules, and cards show only pieces in stock today.",
  mild: "Built for mornings that start cool and finish warm. Every piece fits the club's published rules, and cards show only pieces in stock today.",
  warm: "Built for warm rounds: polos first, lighter pants, one light layer for the early tee time. Every piece fits the club's published rules, and cards show only pieces in stock today.",
};

/**
 * Course outfit, 3 or 4 cards. Cool and mild courses: shirt, mid layer,
 * vest or jacket, pants. Warm courses: two polos, pants and one light layer.
 * Labels name the club's rule, not a product.
 */
function courseOutfit(course: string, plan: OutfitPlan) {
  const base: OutfitSlot = {
    slot: "base",
    label: plan.shirt,
    collection: "shop-tops",
    productTypes: plan.climate === "cool" ? ["Long Sleeve Polo", "Polo"] : ["Polo", "Long Sleeve Polo"],
    max: plan.climate === "warm" ? 2 : 1,
    prefer: plan.prefer.base,
  };
  const mid: OutfitSlot = {
    slot: "mid",
    label: plan.layer ?? (plan.climate === "warm" ? "Light layer for an early tee time" : "Layer for a cool start"),
    collection: "shop-outerwear",
    productTypes: plan.climate === "warm" ? ["Half Zip", "Quarter Zip"] : ["Quarter Zip", "Half Zip", "Sweater"],
    max: 1,
    prefer: plan.prefer.mid,
  };
  const outer: OutfitSlot = {
    slot: "outer",
    label: plan.outer ?? "Vest or jacket",
    collection: "shop-outerwear",
    productTypes: ["Vest", "Jacket"],
    max: 1,
    prefer: plan.prefer.outer,
  };
  const bottoms: OutfitSlot = {
    slot: "bottoms",
    label: plan.pants,
    collection: "shop-bottoms",
    productTypes: ["Pants"],
    max: 1,
    prefer: plan.prefer.bottoms,
  };
  const slots = plan.climate === "warm" ? [base, bottoms, mid] : [base, mid, outer, bottoms];
  return {
    heading: `A ${course} outfit, in stock now`,
    intro: INTRO[plan.climate],
    slots,
  };
}

// Product handles (Shopify), kept here so per-course preferences stay readable.
const P = {
  pimaLs: "olydoe-pima-long-sleeve-polo",
  supima: "olydoe-og-supima-hollow-polo",
  oxford: "olydoe-oxford-pique-polo",
  remy: "quiet-golf-remy-polo-active-pique",
  approach: "rhone-approach-tech-polo",
  backNine: "rhone-back-nine-knit-polo",
  commuter: "rhone-commuter-polo",
  nio: "technically-golf-nio-half-zip",
  merinoQz: "olydoe-merino-ponte-quarter-zip",
  riseQz: "rhone-rise-quarter-zip",
  bristol: "quiet-golf-bristol-polo-sweater",
  longGame: "rhone-long-game-jacket",
  fremont: "duckhead-fremont-sport-performance-quilted-vest-brandy-brown",
  merinoVest: "olydoe-merino-ponte-vest",
  voyage: "rhone-voyage-down-vest",
  chino: "duckhead-classic-fit-gold-school-chino-khaki",
  longDrive: "duckhead-long-drive-performance-five-pocket",
} as const;

/* ------------------------------------------------------------------ */

const PEBBLE = "https://www.pebblebeach.com/plan-my-trip/frequently-asked-questions/";
const PINEHURST = "https://www.pinehurst.com/faqs/";
const KIAWAH = "https://kiawahresort.com/golf/course-faq/";
const KIAWAH_DINING = "https://kiawahresort.com/wp-content/uploads/2026/08/DiningGuide_Brochure_2026_2-1.pdf";
const PGA_WEST = "https://laquintaresort.com/golf/clubhouses/";
const SAWGRASS = "https://tpc.com/sawgrass/wp-content/uploads/sites/51/2024/10/Dress-Code-3.pdf";
const BANDON = "https://bandondunesgolf.com/contact-us/faq/";
const SCOTTSDALE = "https://tpc.com/scottsdale/arrival-process/";
const SEA_PINES_GOLF = "https://www.seapines.com/golf/golf-information";
const SEA_PINES_FAQ = "https://www.seapines.com/faqs";
const BROADMOOR = "https://www.broadmoor.com/activities/golf/rates-and-policies";
const PASATIEMPO = "https://www.pasatiempo.com/index.php/golf/about";

export const DRESS_CODE_GUIDES: WearGuide[] = [
  /* ---------------------------------------------------------------- */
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
    course: { name: "Pebble Beach Golf Links", state: "CA", officialUrl: PEBBLE },
    sources: [
      src("pb-dress", PEBBLE, "Pebble Beach Resorts FAQ",
        "At all golf facilities except The Hay, which has no firm dress code, guests are asked to wear a golf shirt and equivalent outerwear. Both shorts and pants are welcome, so long as they are not denim, cargo, or sweats."),
      src("pb-spikes", PEBBLE, "Pebble Beach Resorts FAQ", "Soft spikes are recommended, but not required."),
      src("pb-weather", PEBBLE, "Pebble Beach Resorts FAQ",
        "The average high temperatures at Pebble Beach range from 58-70 degrees Fahrenheit year-round, but can vary throughout the day. Mornings can be foggy; afternoons are often warmer. It is best to dress in layers and carry a water-resistant wind shirt or jacket."),
    ],
    rules: [
      rule("Shirts", "A golf shirt", "asked", "pb-dress"),
      rule("Outerwear", "Equivalent outerwear", "asked", "pb-dress"),
      rule("Shorts and pants", "Both shorts and pants", "welcome", "pb-dress"),
      rule("Denim, cargo, sweats", "Shorts or pants in denim, cargo or sweats", "not welcome", "pb-dress"),
      rule("Shoes", "Soft spikes", "recommended, not required", "pb-spikes"),
      rule("The Hay", "The resort's short course has no firm dress code", "no firm code", "pb-dress"),
    ],
    sections: [
      {
        heading: "Spyglass Hill",
        paragraphs: [
          "Spyglass Hill Golf Course is one of the Pebble Beach Resorts courses, and the resort's FAQ applies one dress code to all of its golf facilities except The Hay. So the Spyglass rules are the Pebble Beach rules: a golf shirt, equivalent outerwear, and shorts or pants that are not denim, cargo or sweats.",
          "Spyglass sits in the pines and Pebble runs along the water, so plan for one more layer on the morning tee than the forecast suggests.",
          "Planning a spring trip? Our [spring golf layering guide](/blog/what-to-wear-golfing-in-spring) sets the layers for each temperature, from a cold first tee to a warm back nine.",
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
    outfit: courseOutfit("Pebble Beach", { climate: "cool", shirt: "Golf shirt", layer: "Layer for the fog", outer: "Vest for the sea breeze", pants: "Pants (no denim, cargo or sweats)", prefer: { base: [P.pimaLs], mid: [P.merinoQz], outer: [P.voyage], bottoms: [P.longDrive] } }),
    faqs: [
      { q: "Can you wear jeans at Pebble Beach?", a: "Not on the golf course. The Pebble Beach Resorts FAQ says shorts and pants are welcome so long as they are not denim, cargo or sweats. The Hay is the one golf facility with no firm dress code." },
      { q: "Can you wear shorts at Pebble Beach?", a: "Yes. The resort's FAQ says both shorts and pants are welcome, as long as they are not denim, cargo or sweats." },
      { q: "Do you need golf shoes at Pebble Beach?", a: "The FAQ only covers spikes: soft spikes are recommended, but not required." },
      { q: "Is the dress code the same at Spyglass Hill?", a: "Yes. The FAQ's golf dress code covers all of the resort's golf facilities except The Hay, and Spyglass Hill is one of the resort's courses." },
      {
        q: "What should I wear for a morning round at Pebble Beach?",
        a: "Layers. The resort says mornings can be foggy and afternoons are often warmer. Our 50 degree golf guide covers what to wear and when to shed it.",
        link: { text: "50 degree golf guide", href: "/guides/what-to-wear/golf-in-50-degrees" },
      },
    ],
    related: [
      W("golf-in-50-degrees", "What to wear golfing in 50 degrees"),
      W("golf-in-the-wind", "What to wear golfing in the wind"),
      D("pasatiempo", "Pasatiempo dress code (20 minutes from Santa Cruz)"),
      PRIVATE_CLUB, HUB, SHOP_QZ,
    ],
    updatedOn: CHECKED,
  },

  /* ---------------------------------------------------------------- */
  {
    kind: "dress-code",
    slug: "pinehurst",
    path: "/guides/dress-code/pinehurst",
    title: "Pinehurst Dress Code: Golf and Dining Rules | Mully",
    description:
      "The Pinehurst dress code from the resort's own FAQ: collared shirts recommended, no denim or sandals on the course, plus 1895 Grille and Wiregrass rules.",
    h1: "Pinehurst Dress Code",
    label: "Pinehurst",
    answer:
      "Pinehurst recommends collared shirts and well-kept pants or shorts with a belt. Denim, open-toe shoes and sandals are not acceptable on the course or driving range. The 1895 Grille and the Carolina Dining Room require smart casual, with no shorts, tee shirts or hats.",
    course: { name: "Pinehurst Resort", state: "NC", officialUrl: PINEHURST },
    sources: [
      src("ph-golf", PINEHURST, "Pinehurst Resort FAQ",
        "We recommend collared shirts and well-kept pants or shorts with a belt. Denim, open-toe shoes or sandals are not acceptable on the course or driving range."),
      src("ph-dining", PINEHURST, "Pinehurst Resort FAQ",
        "Smart Casual attire is required. This includes a collared shirt, casual slacks or tasteful denim, and closed toe shoes in good condition. Corresponding attire for women is requested."),
      src("ph-dining-2", PINEHURST, "Pinehurst Resort FAQ",
        "Women may wear sandals or open toe shoes, but men are required to wear closed toe footwear. Shorts, tee shirts, and hats are not permitted."),
      src("ph-wiregrass", PINEHURST, "Pinehurst Resort FAQ",
        "Elevated Smart Casual attire is recommended. This includes a collared shirt, casual slacks or tasteful denim, and closed toe shoes in good condition. Shorts are permitted. Tee shirts and hats are not permitted."),
    ],
    rules: [
      rule("Shirts", "Collared shirts", "recommended", "ph-golf"),
      rule("Pants and shorts", "Well-kept pants or shorts with a belt", "recommended", "ph-golf"),
      rule("Denim", "Denim on the course or driving range", "not acceptable", "ph-golf"),
      rule("Shoes", "Open-toe shoes or sandals on the course or driving range", "not acceptable", "ph-golf"),
      rule("1895 Grille and Carolina Dining Room", "Smart casual: a collared shirt, casual slacks or tasteful denim, and closed toe shoes in good condition", "required", "ph-dining"),
      rule("1895 Grille and Carolina Dining Room", "Shorts, tee shirts and hats", "not permitted", "ph-dining-2"),
      rule("Women at dinner", "Sandals or open toe shoes (men need closed toe footwear)", "allowed", "ph-dining-2"),
      rule("Wiregrass", "Elevated smart casual; shorts permitted; no tee shirts or hats", "recommended", "ph-wiregrass"),
    ],
    sections: [
      {
        heading: "The course versus dinner",
        paragraphs: [
          "Denim flips between the course and the dining room. It is not acceptable on the course or the range, but tasteful denim is part of the smart casual code at the 1895 Grille, the Carolina Dining Room and Wiregrass.",
          "Shorts flip the other way. Well-kept shorts with a belt are fine for golf, but the 1895 Grille and the Carolina Dining Room do not permit them, so pack slacks for the evening. Wiregrass permits shorts.",
        ],
      },
    ],
    outfit: courseOutfit("Pinehurst", { climate: "mild", shirt: "Collared shirt", layer: "Layer for a Sandhills morning", outer: "Vest", pants: "Pants that also work at dinner", prefer: { base: [P.oxford], mid: [P.merinoQz], outer: [P.merinoVest], bottoms: [P.chino] } }),
    faqs: [
      { q: "Can you wear jeans at Pinehurst?", a: "Not on the course or the driving range. At the 1895 Grille, the Carolina Dining Room and Wiregrass, tasteful denim is part of the smart casual dress code." },
      { q: "Can you wear shorts at Pinehurst?", a: "On the course, yes: the FAQ recommends well-kept pants or shorts with a belt. At the 1895 Grille and the Carolina Dining Room, shorts are not permitted. Wiregrass permits them." },
      { q: "Do you need a collared shirt at Pinehurst?", a: "The FAQ recommends collared shirts for golf, and a collared shirt is part of the smart casual dress code at the 1895 Grille, the Carolina Dining Room and Wiregrass." },
      { q: "Are sandals allowed at Pinehurst?", a: "Not on the course or the driving range. At the 1895 Grille and the Carolina Dining Room, women may wear sandals or open toe shoes, and men are required to wear closed toe footwear." },
    ],
    related: [
      W("golf-in-45-degrees", "What to wear golfing in 45 degrees"),
      W("golf-in-55-degrees", "What to wear golfing in 55 degrees"),
      { label: "Packing for a Pinehurst trip", href: "/blog/pinehurst-golf-trip-packing-list-spring-2026" },
      HUB, SHOP_QZ,
    ],
    updatedOn: CHECKED,
  },

  /* ---------------------------------------------------------------- */
  {
    kind: "dress-code",
    slug: "kiawah-island",
    path: "/guides/dress-code/kiawah-island",
    title: "Kiawah Island Dress Code: Ocean Course Rules | Mully",
    description:
      "Kiawah Island's golf dress code, from the resort FAQ: no denim of any kind, shorts no more than 5 inches above the knee, collars and sleeves. Plus dinner rules.",
    h1: "Kiawah Island Dress Code (Ocean Course)",
    label: "Kiawah Island",
    answer:
      "Kiawah Island Golf Resort, home of the Ocean Course, requires proper attire at the discretion of the golf staff. Denim of any kind, shorts more than 5 inches above the knee, bathing suits, athletic style shorts and shirts without sleeves or collars are unacceptable. Tennis shoes are acceptable if you don't have golf shoes.",
    course: { name: "The Ocean Course at Kiawah Island Golf Resort", state: "SC", officialUrl: KIAWAH },
    sources: [
      src("ki-golf", KIAWAH, "Kiawah Island Golf Resort course FAQ",
        "Proper attire is required at all times and is at the discretion of the golf staff. Denim of any kind, shorts more than 5” above the knee, bathing suits, athletic style shorts and shirts without sleeves or collars are considered unacceptable."),
      src("ki-shoes", KIAWAH, "Kiawah Island Golf Resort course FAQ",
        "If you do not have golf shoes, tennis shoes are considered acceptable to play golf in."),
      src("ki-ocean-room", KIAWAH_DINING, "Kiawah Island Dining Guide (PDF)",
        "Collared shirts, slacks or well-kept denim, and closed-toed shoes are required for gentlemen over the age of ten; jackets are recommended. Cocktail attire is recommended for ladies. Shorts, sandals, hats, ripped or torn clothing, and athletic attire are not permitted."),
      src("ki-resort", KIAWAH_DINING, "Kiawah Island Dining Guide (PDF)",
        "The recommended attire for all resort-owned dining outlets, excluding The Ocean Room, is resort casual."),
    ],
    rules: [
      rule("Overall", "Proper attire at all times, at the discretion of the golf staff", "required", "ki-golf"),
      rule("Denim", "Denim of any kind", "unacceptable", "ki-golf"),
      rule("Shorts", "Shorts more than 5 inches above the knee, and athletic style shorts", "unacceptable", "ki-golf"),
      rule("Shirts", "Shirts without sleeves or collars", "unacceptable", "ki-golf"),
      rule("Other", "Bathing suits", "unacceptable", "ki-golf"),
      rule("Shoes", "Tennis shoes, if you do not have golf shoes", "acceptable", "ki-shoes"),
      rule("The Ocean Room (men over 10)", "Collared shirts, slacks or well-kept denim, and closed-toed shoes; jackets recommended", "required", "ki-ocean-room"),
      rule("The Ocean Room", "Shorts, sandals, hats, ripped or torn clothing, and athletic attire", "not permitted", "ki-ocean-room"),
      rule("Women at The Ocean Room", "Cocktail attire", "recommended", "ki-ocean-room"),
      rule("Other resort restaurants", "Resort casual", "recommended", "ki-resort"),
    ],
    sections: [
      {
        heading: "The 5 inch rule",
        paragraphs: [
          "Kiawah is one of the few resorts that puts a number on shorts: no more than 5 inches above the knee. Measure from the top of the kneecap with the shorts on. Athletic style shorts are out at any length.",
          "Denim is the other trap. It is unacceptable on the golf courses in any form, but well-kept denim is fine at dinner in The Ocean Room.",
        ],
      },
    ],
    outfit: courseOutfit("Kiawah Island", { climate: "cool", shirt: "Shirt with a collar and sleeves", pants: "Pants (no denim of any kind)", layer: "Layer for the ocean breeze", outer: "Vest for the wind off the Atlantic", prefer: { base: [P.approach], mid: [P.riseQz], outer: [P.fremont], bottoms: [P.longDrive] } }),
    faqs: [
      { q: "Can you wear jeans at Kiawah Island?", a: "Not on the golf courses: the resort's FAQ lists denim of any kind as unacceptable. At The Ocean Room, well-kept denim is allowed with a collared shirt and closed-toed shoes." },
      { q: "How long do shorts need to be at Kiawah?", a: "No more than 5 inches above the knee, per the resort's golf FAQ. Athletic style shorts are unacceptable." },
      { q: "Do you need golf shoes at Kiawah Island?", a: "No. The FAQ says that if you do not have golf shoes, tennis shoes are acceptable to play golf in." },
      { q: "What is the dress code at The Ocean Room?", a: "For gentlemen over the age of ten: collared shirts, slacks or well-kept denim, and closed-toed shoes, with jackets recommended. Cocktail attire is recommended for ladies. Shorts, sandals, hats, ripped or torn clothing, and athletic attire are not permitted." },
    ],
    related: [
      W("golf-in-the-wind", "What to wear golfing in the wind"),
      W("golf-in-55-degrees", "What to wear golfing in 55 degrees"),
      TRIP_LIST, HUB, SHOP_VESTS,
    ],
    updatedOn: CHECKED,
  },

  /* ---------------------------------------------------------------- */
  {
    kind: "dress-code",
    slug: "pga-west",
    path: "/guides/dress-code/pga-west",
    title: "PGA West Dress Code: Golf Attire Rules | Mully",
    description:
      "The PGA West golf dress code from La Quinta Resort's own page: collared shirts, long pants or walking shorts. No denim, T-shirts, tank tops or cargo shorts.",
    h1: "PGA West Dress Code",
    label: "PGA West",
    answer:
      "PGA West accepts collared shirts with long pants or walking shorts. Denim, T-shirts, tank tops, athletic shorts and cargo shorts are unacceptable. La Quinta Resort & Club and PGA West are non-metal spike facilities.",
    course: { name: "PGA West", state: "CA", officialUrl: PGA_WEST },
    sources: [
      src("pw-ok", PGA_WEST, "La Quinta Resort golf clubhouses page", "Collared shirts, long pants or walking shorts."),
      src("pw-no", PGA_WEST, "La Quinta Resort golf clubhouses page", "Denim, T-shirts, tank tops, athletic shorts or cargo shorts."),
      src("pw-spikes", PGA_WEST, "La Quinta Resort golf clubhouses page", "La Quinta Resort & Club and PGA WEST are non-metal spike facilities"),
    ],
    rules: [
      rule("Shirts", "Collared shirts", "acceptable", "pw-ok"),
      rule("Pants and shorts", "Long pants or walking shorts", "acceptable", "pw-ok"),
      rule("Denim", "Denim", "unacceptable", "pw-no"),
      rule("Tops", "T-shirts and tank tops", "unacceptable", "pw-no"),
      rule("Shorts", "Athletic shorts or cargo shorts", "unacceptable", "pw-no"),
      rule("Shoes", "Metal spikes (non-metal spike facilities)", "not allowed", "pw-spikes"),
    ],
    sections: [
      {
        heading: "Dressing for the desert",
        paragraphs: [
          "The resort's page lists acceptable and unacceptable attire, and the lists are short. A collar and walking shorts or long pants cover it.",
          "Winter is peak season in the desert, and the first tee can be cold before the sun clears the mountains. Wear a quarter-zip or a vest early and plan to shed it by the turn.",
        ],
      },
    ],
    outfit: courseOutfit("PGA West", { climate: "warm", shirt: "Collared shirt", pants: "Lighter long pants (no denim)", layer: "Layer for a desert morning", prefer: { base: [P.backNine, P.supima], mid: [P.riseQz], bottoms: [P.longDrive] } }),
    faqs: [
      { q: "Can you wear jeans at PGA West?", a: "No. The resort's golf page lists denim as unacceptable attire." },
      { q: "Can you wear shorts at PGA West?", a: "Walking shorts are acceptable. Athletic shorts and cargo shorts are not." },
      { q: "Do you need a collared shirt at PGA West?", a: "Collared shirts are on the acceptable list, and T-shirts and tank tops are on the unacceptable list." },
      { q: "Are metal spikes allowed at PGA West?", a: "No. La Quinta Resort & Club and PGA West are non-metal spike facilities." },
    ],
    related: [
      W("golf-in-55-degrees", "What to wear golfing in 55 degrees"),
      W("golf-in-50-degrees", "What to wear golfing in 50 degrees"),
      D("tpc-scottsdale", "TPC Scottsdale dress code"),
      TRIP_LIST, HUB, SHOP_QZ,
    ],
    updatedOn: CHECKED,
  },

  /* ---------------------------------------------------------------- */
  {
    kind: "dress-code",
    slug: "tpc-sawgrass",
    path: "/guides/dress-code/tpc-sawgrass",
    title: "TPC Sawgrass Dress Code: The Posted Policy | Mully",
    description:
      "TPC Sawgrass's posted dress code policy, quoted: no cut-off jean shorts, short shorts, gym shorts or tank tops. Collared shirts suggested, golf hats allowed.",
    h1: "TPC Sawgrass Dress Code",
    label: "TPC Sawgrass",
    answer:
      "TPC Sawgrass's posted dress code policy says proper dress is required and asks guests not to wear cut-off jean shorts, short shorts, gym shorts, bathing suits or tank tops. It suggests collared shirts and allows golf hats and flip-flops. The posted policy does not list separate course and clubhouse rules.",
    course: { name: "TPC Sawgrass", state: "FL", officialUrl: SAWGRASS },
    sources: [
      src("ts-required", SAWGRASS, "TPC Sawgrass Dress Code Policy (PDF)",
        "To better deliver on our promise of a refined atmosphere, proper dress is required. Thank you for abiding by our dress code. Children are also expected to abide by our dress code."),
      src("ts-not", SAWGRASS, "TPC Sawgrass Dress Code Policy (PDF)",
        "Any cut-off jean shorts, short shorts, gym shorts, bathing suits, or tank tops."),
      src("ts-suggests", SAWGRASS, "TPC Sawgrass Dress Code Policy (PDF)",
        "TPC Sawgrass suggests collared shirts and allows golf hats and flip-flops. Yoga pants may be worn only if accompanied with a dress top or golf shirt."),
      src("ts-revealing", SAWGRASS, "TPC Sawgrass Dress Code Policy (PDF)", "Any clothing that is excessively revealing."),
    ],
    rules: [
      rule("Overall", "Proper dress", "required", "ts-required"),
      rule("Shorts", "Cut-off jean shorts, short shorts and gym shorts", "thank you for not wearing", "ts-not"),
      rule("Tops", "Tank tops and bathing suits", "thank you for not wearing", "ts-not"),
      rule("Shirts", "Collared shirts", "suggested", "ts-suggests"),
      rule("Hats and shoes", "Golf hats and flip-flops", "allowed", "ts-suggests"),
      rule("Yoga pants", "Only with a dress top or golf shirt", "allowed only with", "ts-suggests"),
      rule("Other", "Clothing that is excessively revealing", "thank you for not wearing", "ts-revealing"),
      rule("Children", "The same dress code", "expected", "ts-required"),
    ],
    sections: [
      {
        heading: "What the policy covers",
        paragraphs: [
          "TPC Sawgrass posts one dress code policy, and it reads as property-wide: it does not split the golf course from the clubhouse or restaurants. It is also short. Collared shirts are suggested, not required.",
          "If you are playing the Stadium Course, a collared golf shirt and golf pants or tailored shorts clear the posted policy with room to spare.",
        ],
      },
    ],
    outfit: courseOutfit("TPC Sawgrass", { climate: "warm", shirt: "Collared shirt (suggested)", pants: "Lighter golf pants", prefer: { base: [P.commuter, P.oxford], mid: [P.merinoQz], bottoms: [P.chino] } }),
    faqs: [
      { q: "Can you wear shorts at TPC Sawgrass?", a: "The posted dress code policy asks guests not to wear cut-off jean shorts, short shorts or gym shorts. It does not list other shorts as off limits." },
      { q: "Do you need a collared shirt at TPC Sawgrass?", a: "The policy suggests collared shirts. Tank tops are on the list of things guests are thanked for not wearing." },
      { q: "Can you wear a hat at TPC Sawgrass?", a: "Yes. The posted policy allows golf hats." },
      {
        q: "What should I wear as a spectator at TPC Sawgrass?",
        a: "The posted policy applies to everyone, children included. Our spectator guide covers what to wear to a tournament.",
        link: { text: "spectator guide", href: "/blog/what-to-wear-golf-tournament-spectator-men" },
      },
    ],
    related: [
      W("golf-in-55-degrees", "What to wear golfing in 55 degrees"),
      W("golf-in-the-rain", "What to wear golfing in the rain"),
      SPECTATOR, HUB, SHOP_QZ,
    ],
    updatedOn: CHECKED,
  },

  /* ---------------------------------------------------------------- */
  {
    kind: "dress-code",
    slug: "bandon-dunes",
    path: "/guides/dress-code/bandon-dunes",
    title: "Bandon Dunes Dress Code: What the Resort Asks | Mully",
    description:
      "The Bandon Dunes dress code from the resort's FAQ: appropriate casual golf attire, soft spikes only, and denim discouraged on the courses. Plus rain gear tips.",
    h1: "Bandon Dunes Dress Code",
    label: "Bandon Dunes",
    answer:
      "Bandon Dunes requests appropriate casual golf attire and soft spikes only. Denim is discouraged on the golf courses but acceptable in all other resort areas. The FAQ sets no collar rule, so dress for the coastal weather first.",
    course: { name: "Bandon Dunes Golf Resort", state: "OR", officialUrl: BANDON },
    sources: [
      src("bd-dress", BANDON, "Bandon Dunes Golf Resort FAQ",
        "Appropriate casual golf attire is requested. Soft spikes only, please. Denim is discouraged on golf courses but acceptable in all other resort areas."),
      src("bd-dry", BANDON, "Bandon Dunes Golf Resort FAQ",
        "On-property, Guest Services can assist with drying wet outerwear (rain gear, rain hats, and rain gloves) only."),
      src("bd-walk", BANDON, "Bandon Dunes Golf Resort FAQ",
        "Bandon Dunes is walking-only, however, riding golf carts are available to all guests with a permanent disability that prevents them from walking their round."),
    ],
    rules: [
      rule("Overall", "Appropriate casual golf attire", "requested", "bd-dress"),
      rule("Shoes", "Soft spikes only", "soft spikes only, please", "bd-dress"),
      rule("Denim on the courses", "Denim", "discouraged", "bd-dress"),
      rule("Denim elsewhere", "Denim in all other resort areas", "acceptable", "bd-dress"),
    ],
    sections: [
      {
        heading: "Dressing for Bandon",
        paragraphs: [
          "Bandon is walking-only (riding carts are for guests with a permanent disability), and the courses sit on the Oregon coast. Layers you can carry and shed matter more than any collar rule.",
          "Guest Services can dry wet rain gear, rain hats and rain gloves, so bring them. Our rain and wind guides cover the layers.",
        ],
        quoteSourceId: "bd-dry",
      },
    ],
    outfit: courseOutfit("Bandon Dunes", { climate: "cool", shirt: "Golf shirt", pants: "Golf pants (denim discouraged)", layer: "Layer for the coast", outer: "Jacket or vest for the walk", prefer: { base: [P.commuter], mid: [P.nio], outer: [P.longGame], bottoms: [P.longDrive] } }),
    faqs: [
      { q: "Can you wear jeans at Bandon Dunes?", a: "Denim is discouraged on the golf courses but acceptable in all other resort areas, per the resort's FAQ." },
      { q: "Do you need a collared shirt at Bandon Dunes?", a: "The FAQ requests appropriate casual golf attire and does not state a collar rule." },
      { q: "What spikes are allowed at Bandon Dunes?", a: "Soft spikes only." },
      {
        q: "What should I wear for rain at Bandon Dunes?",
        a: "Layers and rain gear you can walk in, since the resort is walking-only. Guest Services can help dry wet rain gear, rain hats and rain gloves. Our rain golf guide covers the layers.",
        link: { text: "rain golf guide", href: "/guides/what-to-wear/golf-in-the-rain" },
      },
    ],
    related: [
      W("golf-in-the-rain", "What to wear golfing in the rain"),
      W("golf-in-the-wind", "What to wear golfing in the wind"),
      TRIP_LIST, HUB, SHOP_VESTS,
    ],
    updatedOn: CHECKED,
  },

  /* ---------------------------------------------------------------- */
  {
    kind: "dress-code",
    slug: "tpc-scottsdale",
    path: "/guides/dress-code/tpc-scottsdale",
    title: "TPC Scottsdale Dress Code: Golf Attire Rules | Mully",
    description:
      "The TPC Scottsdale dress code from its arrival page: proper golf attire, Bermuda-length shorts, soft spikes only. Denim jeans and tank tops are not allowed.",
    h1: "TPC Scottsdale Dress Code",
    label: "TPC Scottsdale",
    answer:
      "TPC Scottsdale requires proper golf attire, and shorts must be Bermuda length. Soft spikes only. Denim jeans and tank tops are not allowed.",
    course: { name: "TPC Scottsdale", state: "AZ", officialUrl: SCOTTSDALE },
    sources: [
      src("tsd-dress", SCOTTSDALE, "TPC Scottsdale arrival process page",
        "Proper golf attire is required. Shorts must be Bermuda length. Soft spikes only. DENIM JEANS, AND TANKS TOPS ARE NOT ALLOWED."),
    ],
    rules: [
      rule("Overall", "Proper golf attire", "required", "tsd-dress"),
      rule("Shorts", "Bermuda length", "must be", "tsd-dress"),
      rule("Shoes", "Soft spikes only", "soft spikes only", "tsd-dress"),
      rule("Denim", "Denim jeans", "not allowed", "tsd-dress"),
      rule("Tops", "Tank tops", "not allowed", "tsd-dress"),
    ],
    sections: [
      {
        heading: "Stadium and Champions",
        paragraphs: [
          "The arrival page lists both the Stadium and Champions clubhouses and gives one dress code line, so the same rules apply to both courses.",
          "Bermuda length is the rule to pack for. Shorts that stop near the knee pass. Short inseams do not.",
        ],
      },
    ],
    outfit: courseOutfit("TPC Scottsdale", { climate: "warm", shirt: "Golf shirt", pants: "Lighter golf pants (no denim jeans)", layer: "Layer for a desert morning", prefer: { base: [P.approach, P.remy], mid: [P.nio], bottoms: [P.longDrive] } }),
    faqs: [
      { q: "Can you wear jeans at TPC Scottsdale?", a: "No. The arrival page says denim jeans are not allowed." },
      { q: "How long do shorts need to be at TPC Scottsdale?", a: "Bermuda length, per the arrival page." },
      { q: "What spikes are allowed at TPC Scottsdale?", a: "Soft spikes only." },
      {
        q: "What should I wear to the WM Phoenix Open?",
        a: "Spectators are not playing the course, so the golf dress code is not the guide. Our spectator guide covers what to wear to a tournament.",
        link: { text: "spectator guide", href: "/blog/what-to-wear-golf-tournament-spectator-men" },
      },
    ],
    related: [
      W("golf-in-55-degrees", "What to wear golfing in 55 degrees"),
      W("golf-in-40-degrees", "What to wear golfing in 40 degrees"),
      D("pga-west", "PGA West dress code"),
      SPECTATOR, HUB, SHOP_QZ,
    ],
    updatedOn: CHECKED,
  },

  /* ---------------------------------------------------------------- */
  {
    kind: "dress-code",
    slug: "harbour-town",
    path: "/guides/dress-code/harbour-town",
    title: "Harbour Town Dress Code: Golf and Dining Rules | Mully",
    description:
      "The Harbour Town dress code from Sea Pines: shorts no more than 4 inches above the knee, no denim or cargo, hats bill forward, soft spikes only. Dining too.",
    h1: "Harbour Town Dress Code",
    label: "Harbour Town",
    answer:
      "The Sea Pines Resort golf dress code, which covers Harbour Town Golf Links, allows only conventional and appropriate golf attire. Shorts should rise no more than four inches above the knee for men and ladies. Tennis shorts, cargo shorts or pants, denim, non-collared shirts and T-shirts are inappropriate. Hats are worn bill forward, and only soft spikes are permitted.",
    course: { name: "Harbour Town Golf Links", state: "SC", officialUrl: SEA_PINES_GOLF },
    sources: [
      src("ht-attire", SEA_PINES_GOLF, "Sea Pines golf information",
        "Only conventional and appropriate golf attire may be worn on club grounds, the golf course and practice areas."),
      src("ht-shorts", SEA_PINES_GOLF, "Sea Pines golf information",
        "Shorts should rise no more than four inches above the knee for men and ladies. Apparel such as tennis shorts, cargo shorts/pants, denim shorts/pants, non-collared shirts and T-shirts are considered inappropriate."),
      src("ht-hats", SEA_PINES_GOLF, "Sea Pines golf information",
        "Hats are to be worn in the bill-forward position. Only golf shoes with soft spikes are permitted."),
      src("ht-dining-men", SEA_PINES_FAQ, "Sea Pines Resort FAQ",
        "Proper resort gentlemen’s attire includes dress slacks, khaki slacks, dress jeans and dress shorts. Gentlemen are asked to wear a collared shirt or collarless dress shirt. Proper resort attire does not include t-shirts, tank tops, workout or swim apparel. Men’s hats are not permitted when dining inside."),
      src("ht-dining-women", SEA_PINES_FAQ, "Sea Pines Resort FAQ",
        "Proper resort ladies attire includes dress slacks, dress jeans, dress shorts, dresses, skirts and blouses. Proper resort attire does not include t-shirts, workout or swim apparel."),
    ],
    rules: [
      rule("Overall", "Conventional and appropriate golf attire on club grounds, the course and practice areas", "only", "ht-attire"),
      rule("Shorts (men and ladies)", "No more than four inches above the knee", "should", "ht-shorts"),
      rule("Shorts and pants", "Tennis shorts, cargo shorts or pants, denim shorts or pants", "inappropriate", "ht-shorts"),
      rule("Shirts", "Non-collared shirts and T-shirts", "inappropriate", "ht-shorts"),
      rule("Hats", "Worn in the bill-forward position", "are to be", "ht-hats"),
      rule("Shoes", "Golf shoes with soft spikes only", "only permitted", "ht-hats"),
      rule("Dining, men (proper resort attire)", "Dress slacks, khaki slacks, dress jeans or dress shorts, with a collared shirt or collarless dress shirt", "asked", "ht-dining-men"),
      rule("Dining, men", "Hats when dining inside", "not permitted", "ht-dining-men"),
      rule("Dining, women (proper resort attire)", "Dress slacks, dress jeans, dress shorts, dresses, skirts and blouses", "includes", "ht-dining-women"),
    ],
    sections: [
      {
        heading: "Four inches, and the hat",
        paragraphs: [
          "Harbour Town puts a number on shorts: no more than four inches above the knee, for men and ladies. It also spells out the hat rule, bill forward, which most clubs leave unwritten.",
          "Denim flips at dinner. Denim is inappropriate on the course, but dress jeans are part of proper resort attire in the Sea Pines restaurants.",
        ],
      },
    ],
    outfit: courseOutfit("Harbour Town", { climate: "warm", shirt: "Collared shirt", pants: "Lighter golf pants (no denim or cargo)", layer: "Layer for the sound breeze", prefer: { base: [P.oxford, P.backNine], mid: [P.riseQz], bottoms: [P.chino] } }),
    faqs: [
      { q: "Can you wear jeans at Harbour Town?", a: "Not on the course: denim shorts and pants are listed as inappropriate. At Sea Pines restaurants with proper resort attire, dress jeans are included." },
      { q: "How long do shorts need to be at Harbour Town?", a: "Shorts should rise no more than four inches above the knee, for men and ladies. Tennis shorts and cargo shorts are inappropriate." },
      { q: "Can you wear a hat backwards at Harbour Town?", a: "No. The Sea Pines golf information page says hats are to be worn in the bill-forward position." },
      { q: "Is there a dress code for the restaurants at Sea Pines?", a: "Yes. Proper resort attire for gentlemen includes dress slacks, khaki slacks, dress jeans and dress shorts, with a collared shirt or collarless dress shirt. Men's hats are not permitted when dining inside." },
    ],
    related: [
      W("golf-in-55-degrees", "What to wear golfing in 55 degrees"),
      W("golf-in-the-wind", "What to wear golfing in the wind"),
      TRIP_LIST, HUB, SHOP_QZ,
    ],
    updatedOn: CHECKED,
  },

  /* ---------------------------------------------------------------- */
  {
    kind: "dress-code",
    slug: "the-broadmoor",
    path: "/guides/dress-code/the-broadmoor",
    title: "The Broadmoor Golf Dress Code: Men and Women | Mully",
    description:
      "The Broadmoor golf dress code from the resort's own page: collars and sleeves, slacks or Bermuda-length shorts, soft spikes. No jeans. Hats off in The Grille.",
    h1: "The Broadmoor Golf Dress Code",
    label: "The Broadmoor",
    answer:
      "The Broadmoor requires gentlemen to wear traditional golf shirts with collars and sleeves, with golf slacks or Bermuda-length shorts. Jeans, short shorts, cut-offs, halter or tank tops, T-shirts and jogging suits are not permitted. Soft spikes are required, though flat, rubber-soled shoes are also acceptable. The code covers the putting green and practice areas too.",
    course: { name: "The Broadmoor Golf Club", state: "CO", officialUrl: BROADMOOR },
    sources: [
      src("bm-men", BROADMOOR, "The Broadmoor golf rates and policies",
        "Traditional golf shirts must have collars and sleeves. Golf slacks or Bermuda-length shorts are required."),
      src("bm-women", BROADMOOR, "The Broadmoor golf rates and policies",
        "Slacks, skirts, or Bermuda-length shorts are required for all golfers. Shirts with collars or sleeves are required."),
      src("bm-shoes", BROADMOOR, "The Broadmoor golf rates and policies",
        "Traditional golf shoes with soft spikes are required for all golfers; however, flat, rubber-soled shoes are also acceptable."),
      src("bm-not", BROADMOOR, "The Broadmoor golf rates and policies",
        "Jeans, short shorts, cut-offs, halter or tank tops, T-shirts, and jogging suits are not permitted."),
      src("bm-scope", BROADMOOR, "The Broadmoor golf rates and policies",
        "The Broadmoor Golf Club dress code applies to all the golf course offerings, to include the putting green and practice areas. We ask that all hats be removed when entering The Grille, The Grille Lounge, and the Member's Lounge."),
    ],
    rules: [
      rule("Shirts (men)", "Traditional golf shirts with collars and sleeves", "required", "bm-men"),
      rule("Pants and shorts (men)", "Golf slacks or Bermuda-length shorts", "required", "bm-men"),
      rule("Women", "Slacks, skirts or Bermuda-length shorts, and shirts with collars or sleeves", "required", "bm-women"),
      rule("Shoes", "Soft spikes; flat, rubber-soled shoes also acceptable", "required", "bm-shoes"),
      rule("Not permitted", "Jeans, short shorts, cut-offs, halter or tank tops, T-shirts and jogging suits", "not permitted", "bm-not"),
      rule("Practice areas", "The dress code applies to the putting green and practice areas", "applies", "bm-scope"),
      rule("The Grille and lounges", "Hats removed in The Grille, The Grille Lounge and the Member's Lounge", "asked", "bm-scope"),
    ],
    sections: [
      {
        heading: "One word apart",
        paragraphs: [
          "The men's and women's rules differ by one word. Men need shirts with collars and sleeves. Women need shirts with collars or sleeves.",
          "Colorado Springs mornings are cool for much of the season, so the slacks option is the one most golfers pack. Bermuda length is the shorts rule.",
        ],
      },
    ],
    outfit: courseOutfit("Broadmoor", { climate: "mild", shirt: "Golf shirt with a collar and sleeves", pants: "Golf slacks", layer: "Layer for a mountain morning", outer: "Vest", prefer: { base: [P.pimaLs], mid: [P.nio], outer: [P.fremont], bottoms: [P.chino] } }),
    faqs: [
      { q: "Can you wear jeans at The Broadmoor golf course?", a: "No. Jeans are on the list of attire that is not permitted, along with short shorts, cut-offs, halter or tank tops, T-shirts and jogging suits." },
      { q: "Can you wear shorts at The Broadmoor?", a: "Bermuda-length shorts, yes. Short shorts and cut-offs are not permitted." },
      { q: "What is the dress code for women at The Broadmoor?", a: "Slacks, skirts or Bermuda-length shorts, and shirts with collars or sleeves." },
      { q: "Do you need golf shoes at The Broadmoor?", a: "Traditional golf shoes with soft spikes are required for all golfers, but flat, rubber-soled shoes are also acceptable." },
      { q: "Can you wear a hat in The Grille?", a: "The resort asks that all hats be removed when entering The Grille, The Grille Lounge and the Member's Lounge." },
    ],
    related: [
      W("golf-in-40-degrees", "What to wear golfing in 40 degrees"),
      W("golf-in-50-degrees", "What to wear golfing in 50 degrees"),
      TRIP_LIST, HUB, SHOP_VESTS,
    ],
    updatedOn: CHECKED,
  },

  /* ---------------------------------------------------------------- */
  {
    kind: "dress-code",
    slug: "pasatiempo",
    path: "/guides/dress-code/pasatiempo",
    title: "Pasatiempo Dress Code: Men's and Women's Rules | Mully",
    description:
      "The Pasatiempo dress code, quoted: collars and sleeves, golf brand hoodies allowed, shorts above the knee, shirts tucked. No denim, and the club defines cargo.",
    h1: "Pasatiempo Dress Code",
    label: "Pasatiempo",
    answer:
      "Pasatiempo permits shirts with sleeves and collars, turtlenecks, mock turtlenecks, golf brand hoodies, slacks and golf brand shorts above the knee. Shirts should be tucked in and hats worn bill forward. Denim pants, cargo, sweatpants and athletic shorts are not permitted, and metal spikes are not allowed.",
    course: { name: "Pasatiempo Golf Club", state: "CA", officialUrl: PASATIEMPO },
    sources: [
      src("pa-men-ok", PASATIEMPO, "Pasatiempo Golf Club dress code",
        "Shirts with sleeves and collars, turtleneck, mock turtleneck, golf brand hoodies, slacks, and golf brand shorts that are above the knee. Hats must be worn with the bill forward, and shirts should be tucked in."),
      src("pa-men-no", PASATIEMPO, "Pasatiempo Golf Club dress code",
        "Tank tops, tee shirts, sleeveless shirts, cut-offs, sweatpants, denim pants, boardshorts, bathing suits, bike shorts, cargo* shorts/pants and other athletic shorts and pants, attire displaying profanity or suggestive pictures."),
      src("pa-cargo", PASATIEMPO, "Pasatiempo Golf Club dress code",
        "“cargo” is defined as pockets that are stitched onto the outside mid-thigh of the garment."),
      src("pa-shoes", PASATIEMPO, "Pasatiempo Golf Club dress code",
        "Golf shoes must meet the approval of the Pro Shop; metal spikes are not allowed."),
      src("pa-women-ok", PASATIEMPO, "Pasatiempo Golf Club dress code",
        "Golf brand shirts and blouses, golf brand dresses, golf brand skirts & slacks, golf brand shorts, and leggings are permissible if worn under skirts or skorts. Hats must be worn with the bill forward."),
      src("pa-women-no", PASATIEMPO, "Pasatiempo Golf Club dress code",
        "Tank tops, halter tops, non-golf brand racerback tops, cut-offs, bathing suits, sweatpants, denim pants or skirts, cargo* shorts/pants/skirts, tennis dresses, yoga shorts, and athletic shorts, and attire displaying profanity or suggestive pictures."),
    ],
    rules: [
      rule("Shirts (men)", "Shirts with sleeves and collars, turtleneck, mock turtleneck, golf brand hoodies", "permitted", "pa-men-ok"),
      rule("Pants and shorts (men)", "Slacks, and golf brand shorts above the knee", "permitted", "pa-men-ok"),
      rule("Tucked and forward", "Shirts tucked in, hats worn bill forward", "should, must", "pa-men-ok"),
      rule("Not permitted (men)", "Tank tops, tee shirts, sleeveless shirts, cut-offs, sweatpants, denim pants, boardshorts, bathing suits, bike shorts, cargo and other athletic shorts and pants", "not permitted", "pa-men-no"),
      rule("Cargo, defined", "Pockets stitched onto the outside mid-thigh of the garment", "definition", "pa-cargo"),
      rule("Shoes", "Golf shoes approved by the Pro Shop; no metal spikes", "not allowed", "pa-shoes"),
      rule("Women", "Golf brand shirts, blouses, dresses, skirts, slacks and shorts; leggings only under skirts or skorts", "permitted", "pa-women-ok"),
      rule("Not permitted (women)", "Tank tops, halter tops, non-golf brand racerback tops, cut-offs, denim pants or skirts, cargo, tennis dresses, yoga shorts and athletic shorts", "not permitted", "pa-women-no"),
    ],
    sections: [
      {
        heading: "Hoodies yes, cargo no",
        paragraphs: [
          "Pasatiempo is one of the few clubs that permits golf brand hoodies, and one of the few that defines cargo: pockets stitched onto the outside mid-thigh. A five-pocket golf pant is not cargo by that definition.",
          "Shirts should be tucked in. If your polo is cut to wear untucked, tuck it here.",
        ],
      },
    ],
    outfit: courseOutfit("Pasatiempo", { climate: "cool", shirt: "Shirt with sleeves and a collar (tucked in)", pants: "Slacks (no cargo or denim)", layer: "Layer for a Santa Cruz morning", outer: "Vest for the marine layer", prefer: { base: [P.remy], mid: [P.merinoQz], outer: [P.merinoVest], bottoms: [P.chino] } }),
    faqs: [
      { q: "Can you wear a hoodie at Pasatiempo?", a: "Yes, a golf brand hoodie is on the permitted list for men." },
      { q: "Can you wear jeans at Pasatiempo?", a: "No. Denim pants are not permitted for men, and denim pants or skirts are not permitted for women." },
      { q: "Do shirts need to be tucked in at Pasatiempo?", a: "Yes. The club says shirts should be tucked in and hats worn with the bill forward." },
      { q: "What counts as cargo at Pasatiempo?", a: "The club defines cargo as pockets that are stitched onto the outside mid-thigh of the garment." },
      {
        q: "Quarter-zip or hoodie at Pasatiempo?",
        a: "Either passes here, as long as the hoodie is a golf brand. Our quarter zip vs hoodie guide covers when each one works best.",
        link: { text: "quarter zip vs hoodie guide", href: "/blog/golf-quarter-zip-vs-hoodie" },
      },
    ],
    related: [
      W("golf-in-50-degrees", "What to wear golfing in 50 degrees"),
      W("golf-in-the-wind", "What to wear golfing in the wind"),
      D("pebble-beach", "Pebble Beach dress code"),
      { label: "Quarter zip vs hoodie", href: "/blog/golf-quarter-zip-vs-hoodie" },
      HUB,
    ],
    updatedOn: CHECKED,
  },
];
