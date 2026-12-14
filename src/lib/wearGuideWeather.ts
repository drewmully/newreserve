/**
 * Weather pages (/guides/what-to-wear/[slug]).
 *
 * Product slots name only what the shop carries; cards are filled live from
 * Shopify (in stock only). Generic advice may name a category we don't carry
 * (base layers, gloves, rain gear, a beanie) but never links it. Rain and wind
 * pages say "water-repellent" only where the product's own copy supports it,
 * and never claim windproof or the other word. Types live in wearGuides.ts.
 */
import type { OutfitSlot, WearGuide } from "@/lib/wearGuides";

const UPDATED = "2026-12-07";

const HUB = { label: "All what to wear guides", href: "/guides/what-to-wear" };
const W = (slug: string, label: string) => ({ label, href: `/guides/what-to-wear/${slug}` });
const D = (slug: string, label: string) => ({ label, href: `/guides/dress-code/${slug}` });
const SHOP_QZ = { label: "Golf quarter-zips", href: "/shop/quarter-zips" };
const SHOP_VESTS = { label: "Golf vests", href: "/shop/vests" };
const SYSTEM_PARA =
  "Base, mid and outer is the same system golfers use at every temperature, just with different weights. Our [layering system guide](/blog/major-week-layering-system-golf-2026) walks through it, and [quarter zip vs hoodie](/blog/golf-quarter-zip-vs-hoodie) covers which mid layer works where.";

const LS_POLO: OutfitSlot = { slot: "base", label: "Base: long-sleeve polo", collection: "shop-tops", productTypes: ["Long Sleeve Polo", "Polo"], max: 1 };
const POLO: OutfitSlot = { slot: "base", label: "Base: polo", collection: "shop-tops", productTypes: ["Polo", "Long Sleeve Polo"], max: 1 };
const ZIP: OutfitSlot = { slot: "mid", label: "Mid: quarter-zip", collection: "shop-outerwear", productTypes: ["Quarter Zip", "Half Zip"], max: 1 };
const ZIP_OR_SWEATER: OutfitSlot = { slot: "mid", label: "Mid: quarter-zip or sweater", collection: "shop-outerwear", productTypes: ["Quarter Zip", "Half Zip", "Sweater"], max: 1 };
const VEST: OutfitSlot = { slot: "outer", label: "Outer: vest", collection: "shop-outerwear", productTypes: ["Vest"], max: 1 };
const PANTS: OutfitSlot = { slot: "bottoms", label: "Bottoms: pants", collection: "shop-bottoms", productTypes: ["Pants"], max: 1 };

export const WEATHER_GUIDES: WearGuide[] = [
  /* ---------------------------------------------------------------- */
  {
    kind: "weather",
    slug: "golf-in-40-degrees",
    path: "/guides/what-to-wear/golf-in-40-degrees",
    title: "What to Wear Golfing in 40 Degree Weather | Mully",
    description:
      "What to wear golfing in 40 degrees: a long-sleeve polo over a thermal base layer, a quarter-zip or sweater, a vest or jacket, and pants. Plus hands and head.",
    h1: "What to Wear Golfing in 40 Degrees",
    label: "40 degrees",
    answer:
      "At 40 degrees, wear a thermal base layer under a long-sleeve polo, a quarter-zip or golf sweater over it, and a vest or jacket on top. Wear pants. Warm hands and a warm head matter as much as the layers, so pack winter gloves and a beanie.",
    sources: [],
    band: {
      label: "40 degrees",
      items: [
        { heading: "On the first tee", text: "40 degrees is the low end of comfortable golf. Frost delays are common, the ball feels hard off the face, and your hands go first." },
        { heading: "When to shed a layer", text: "Most rounds at 40 keep every layer on. If the sun comes out and you warm up walking, unzip the mid layer before you take anything off." },
      ],
    },
    sections: [
      {
        heading: "The layer logic",
        paragraphs: [
          "Base: a thermal base layer from your own drawer, with a long-sleeve polo over it. The polo keeps the collar the dress code asks for.",
          "Mid: a merino quarter-zip or a golf sweater. Pick one you can swing in without it riding up.",
          "Outer: a vest if it's calm, a jacket if there's wind. Layer three thin pieces rather than one heavy coat.",
          "Bottoms: pants. A thin base layer under them works on the coldest mornings.",
          "Hands and head: winter golf gloves or cart mitts between shots, hand warmers in your pockets, and a beanie for the walk. Take the mitts off to putt.",
        ],
      },
      { heading: "The full system", paragraphs: [SYSTEM_PARA] },
    ],
    outfit: {
      heading: "A 40 degree outfit, in stock now",
      intro: "One piece per layer. Cards show only pieces in stock today.",
      slots: [
        LS_POLO,
        ZIP_OR_SWEATER,
        { slot: "outer", label: "Outer: vest or jacket", collection: "shop-outerwear", productTypes: ["Vest", "Jacket"], max: 1 },
        PANTS,
      ],
    },
    faqs: [
      { q: "Is 40 degrees too cold to golf?", a: "No, but it's the low end. With a base layer, three thin layers on top and warm hands, a 40 degree round is very playable. Expect the ball to fly shorter in cold air." },
      { q: "How many layers should I wear golfing in 40 degrees?", a: "Four on top: a thermal base layer, a long-sleeve polo, a quarter-zip or sweater, and a vest or jacket. Thin layers let you swing and adjust." },
      { q: "What should I wear on my hands golfing in the cold?", a: "Winter golf gloves, or cart mitts you pull on between shots, plus hand warmers in your pockets. Most golfers take the mitts off to putt." },
      {
        q: "What should I wear golfing in 45 degrees?",
        a: "Drop the thermal base layer if the sun is out and keep the rest. Our 45 degree golf guide covers it.",
        link: { text: "45 degree golf guide", href: "/guides/what-to-wear/golf-in-45-degrees" },
      },
    ],
    related: [
      W("golf-in-45-degrees", "What to wear golfing in 45 degrees"),
      D("the-broadmoor", "The Broadmoor golf dress code"),
      D("pinehurst", "Pinehurst dress code"),
      D("tpc-scottsdale", "TPC Scottsdale dress code"),
      HUB, SHOP_QZ,
    ],
    updatedOn: UPDATED,
  },

  /* ---------------------------------------------------------------- */
  {
    kind: "weather",
    slug: "golf-in-45-degrees",
    path: "/guides/what-to-wear/golf-in-45-degrees",
    title: "What to Wear Golfing in 45 Degree Weather | Mully",
    description:
      "What to wear golfing in 45 degrees: a long-sleeve polo, a quarter-zip, a vest and pants, with a thin base layer if it's gray. Layer logic and pieces in stock.",
    h1: "What to Wear Golfing in 45 Degrees",
    label: "45 degrees",
    answer:
      "At 45 degrees, wear a long-sleeve polo, a quarter-zip over it and a vest on top, with pants. If it's gray or breezy, add a thin base layer under the polo. Keep the vest on longer than you think.",
    sources: [],
    band: {
      label: "45 degrees",
      items: [
        { heading: "On the first tee", text: "45 degrees in the morning shade feels like 40. The first few holes are about keeping your core and hands warm enough to make a full turn." },
        { heading: "When to shed a layer", text: "If the sun comes out, unzip the quarter-zip first. The vest comes off on the back nine, if at all." },
      ],
    },
    sections: [
      {
        heading: "The layer logic",
        paragraphs: [
          "Base: a long-sleeve polo. On a gray morning, a thin base layer from your own drawer goes underneath.",
          "Mid: a merino or stretch quarter-zip. It's the layer you adjust most, so pick one with a zip that's easy to work with a glove on.",
          "Outer: a vest. It keeps your core warm and your arms free to turn.",
          "Bottoms: pants. Chinos or five-pocket performance pants.",
          "Hands: winter golf gloves or cart mitts between shots on the early holes.",
        ],
      },
      { heading: "The full system", paragraphs: [SYSTEM_PARA] },
    ],
    outfit: {
      heading: "A 45 degree outfit, in stock now",
      intro: "One piece per layer. Cards show only pieces in stock today.",
      slots: [LS_POLO, ZIP, VEST, PANTS],
    },
    faqs: [
      { q: "Is 45 degrees too cold to golf?", a: "No. With a long-sleeve polo, a quarter-zip and a vest, 45 degrees is very playable. Many golfers take one more club in cold air." },
      { q: "Do I need a base layer at 45 degrees?", a: "On a sunny, calm day, a long-sleeve polo is enough. If it's gray or breezy, a thin base layer underneath makes the front nine more comfortable." },
      { q: "Vest or jacket at 45 degrees?", a: "A vest, unless it's windy or wet. A vest keeps your core warm without sleeves on your swing." },
      {
        q: "What should I wear golfing in 50 degrees?",
        a: "The same three layers, and the vest comes off sooner. Our 50 degree golf guide covers it.",
        link: { text: "50 degree golf guide", href: "/guides/what-to-wear/golf-in-50-degrees" },
      },
    ],
    related: [
      W("golf-in-40-degrees", "What to wear golfing in 40 degrees"),
      W("golf-in-50-degrees", "What to wear golfing in 50 degrees"),
      D("pinehurst", "Pinehurst dress code"),
      D("bandon-dunes", "Bandon Dunes dress code"),
      D("the-broadmoor", "The Broadmoor golf dress code"),
      HUB, SHOP_VESTS,
    ],
    updatedOn: UPDATED,
  },

  /* ---------------------------------------------------------------- */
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
      label: "50 degrees",
      items: [
        { heading: "On the first tee", text: "50 degrees on the first tee feels colder than it sounds, especially with dew on the grass and the sun still low. Your hands and core feel it first, and a stiff first swing is the usual cost." },
        { heading: "When to shed a layer", text: "By the 6th hole you're warm from walking. By the turn the vest goes in the bag. If it stays gray and breezy, keep the vest on and unzip the quarter-zip instead." },
      ],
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
      { heading: "The full system", paragraphs: [SYSTEM_PARA] },
    ],
    outfit: {
      heading: "A 50 degree outfit, in stock now",
      intro: "One piece per layer. Cards show only pieces in stock today.",
      slots: [LS_POLO, ZIP_OR_SWEATER, VEST, PANTS],
    },
    faqs: [
      { q: "Is 50 degrees too cold to golf?", a: "No. 50 degrees is very playable with three layers. The ball flies a little shorter in cold air, so many golfers take one more club." },
      { q: "Should I wear a jacket golfing in 50 degrees?", a: "Usually a vest is better. It keeps your core warm without sleeves on your swing. Save a jacket for wind or rain." },
      { q: "Can I wear shorts golfing in 50 degrees?", a: "You can, but most golfers wear pants until it's closer to 60. Chinos or five-pocket performance pants keep you warm without bulk." },
      {
        q: "What should I wear golfing in spring?",
        a: "Spring swings from the 40s to the 70s in one week. Our spring golf guide covers each temperature.",
        link: { text: "spring golf guide", href: "/blog/what-to-wear-golfing-in-spring" },
      },
    ],
    related: [
      D("pebble-beach", "Pebble Beach dress code"),
      W("golf-in-45-degrees", "What to wear golfing in 45 degrees"),
      W("golf-in-55-degrees", "What to wear golfing in 55 degrees"),
      { label: "What to wear golfing in spring", href: "/blog/what-to-wear-golfing-in-spring" },
      HUB, SHOP_VESTS,
    ],
    updatedOn: UPDATED,
  },

  /* ---------------------------------------------------------------- */
  {
    kind: "weather",
    slug: "golf-in-55-degrees",
    path: "/guides/what-to-wear/golf-in-55-degrees",
    title: "What to Wear Golfing in 55 Degree Weather | Mully",
    description:
      "What to wear golfing in 55 degrees: a polo, a quarter-zip you can unzip, pants, and a vest only if it's breezy. The layer logic, plus pieces in stock.",
    h1: "What to Wear Golfing in 55 Degrees",
    label: "55 degrees",
    answer:
      "At 55 degrees, wear a polo with a quarter-zip over it, and pants. Add a vest only if it's breezy or the round starts early. By the back nine, the quarter-zip may be the only layer you need.",
    sources: [],
    band: {
      label: "55 degrees",
      items: [
        { heading: "On the first tee", text: "55 degrees is the easiest cool-weather round to dress for. The quarter-zip does the work, and the first swing feels normal." },
        { heading: "When to shed a layer", text: "Unzip by the 4th hole. If the sun is out, the quarter-zip comes off around the turn and you finish in the polo." },
      ],
    },
    sections: [
      {
        heading: "The layer logic",
        paragraphs: [
          "Base: a short-sleeve or long-sleeve polo. At 55 the polo is the layer you finish in, so pick the one you like most.",
          "Mid: a quarter-zip. A lighter stretch zip works better than heavy merino at this temperature.",
          "Outer: optional. A vest for an early tee time or a breeze, then into the bag.",
          "Bottoms: pants. Shorts start to make sense closer to 60.",
        ],
      },
      {
        heading: "The full system",
        paragraphs: [
          SYSTEM_PARA,
          "55 is a typical spring morning. For a week that swings from the 40s to the 70s, our guide to [spring golf outfits by temperature](/blog/what-to-wear-golfing-in-spring) sets the layers for each one.",
        ],
      },
    ],
    outfit: {
      heading: "A 55 degree outfit, in stock now",
      intro: "One piece per layer. Cards show only pieces in stock today.",
      slots: [POLO, ZIP, { ...VEST, label: "Outer: vest (optional)" }, PANTS],
    },
    faqs: [
      { q: "Is 55 degrees cold for golf?", a: "It's cool, not cold. A polo and a quarter-zip cover most of the round." },
      { q: "Do I need a vest at 55 degrees?", a: "Only if it's breezy or you tee off early. Otherwise the quarter-zip is enough." },
      { q: "Can I wear shorts golfing in 55 degrees?", a: "You can, in sun with no wind. Most golfers still wear pants until it's closer to 60." },
      {
        q: "Quarter-zip or hoodie at 55 degrees?",
        a: "A quarter-zip is easier to adjust mid-round and passes more dress codes. Our quarter zip vs hoodie guide covers the trade-offs.",
        link: { text: "quarter zip vs hoodie guide", href: "/blog/golf-quarter-zip-vs-hoodie" },
      },
    ],
    related: [
      W("golf-in-50-degrees", "What to wear golfing in 50 degrees"),
      D("pga-west", "PGA West dress code"),
      D("tpc-scottsdale", "TPC Scottsdale dress code"),
      D("harbour-town", "Harbour Town dress code"),
      HUB, SHOP_QZ,
    ],
    updatedOn: UPDATED,
  },

  /* ---------------------------------------------------------------- */
  {
    kind: "weather",
    slug: "golf-in-the-rain",
    path: "/guides/what-to-wear/golf-in-the-rain",
    title: "What to Wear Golfing in the Rain | Mully",
    description:
      "What to wear golfing in the rain: a quick-drying polo, a quarter-zip, a vest with a water-repellent finish and a towel. When to switch to full rain gear.",
    h1: "What to Wear Golfing in the Rain",
    label: "Rain",
    answer:
      "For light or passing rain, wear a quick-drying polo, a thin quarter-zip and a vest with a water-repellent finish, and keep a towel on the bag. In steady rain, a rain jacket, rain pants and rain gloves are the right call. The goal is dry hands and grips.",
    sources: [],
    band: {
      label: "Rain",
      items: [
        { heading: "Light or passing rain", text: "Showers that come and go. A water-repellent vest over a quarter-zip sheds a passing shower and keeps your arms free." },
        { heading: "Steady rain", text: "Rain that sets in for the round. Switch to a rain jacket and rain pants, and keep your layers underneath thin." },
      ],
    },
    sections: [
      {
        heading: "The layer logic",
        paragraphs: [
          "Base: a polo that manages moisture and dries fast. Cotton holds water, so skip it.",
          "Mid: a thin quarter-zip. Thin layers dry faster and fit under rain gear if the rain sets in.",
          "Outer: a vest with a water-repellent (DWR) finish for light rain. For steady rain, a rain jacket and rain pants.",
          "Hands and grips: rain gloves, a spare glove in a plastic bag, and a towel under the umbrella.",
        ],
      },
      {
        heading: "Picking rain gear",
        paragraphs: [
          "Full rain suits are a category of their own. Our [golf rain gear guide](/blog/best-golf-rain-gear-for-spring-2026) covers how to pick a rain jacket and rain pants.",
          "Spring rounds often bring a shower, a cold start and a warm finish in the same day. Our [spring golf layering guide](/blog/what-to-wear-golfing-in-spring) covers wind, rain and the clubhouse together.",
        ],
      },
    ],
    outfit: {
      heading: "A rain round outfit, in stock now",
      intro: "Pieces for light rain. Cards show only pieces in stock today.",
      slots: [
        { slot: "base", label: "Base: moisture-managing polo", collection: "shop-tops", productTypes: ["Polo"], max: 1, handles: ["rhone-commuter-polo"] },
        { slot: "mid", label: "Mid: quarter-zip", collection: "shop-outerwear", productTypes: ["Quarter Zip", "Half Zip"], max: 1 },
        { slot: "outer", label: "Outer: vest with a water-repellent (DWR) finish", collection: "shop-outerwear", productTypes: ["Vest"], max: 1, handles: ["rhone-voyage-down-vest"] },
        { slot: "bottoms", label: "Bottoms: performance five-pocket pants", collection: "shop-bottoms", productTypes: ["Pants"], max: 1, prefer: ["duckhead-long-drive-performance-five-pocket"] },
      ],
    },
    faqs: [
      { q: "What should I wear golfing in light rain?", a: "A quick-drying polo, a thin quarter-zip and a vest with a water-repellent finish. Keep a towel on the bag for your grips." },
      { q: "When do I need full rain gear?", a: "When the rain sets in for the round. A rain jacket, rain pants and rain gloves keep you playing." },
      { q: "How do I keep my grips dry in the rain?", a: "Keep a towel under the umbrella or inside the bag hood, wear rain gloves, and keep a spare glove in a plastic bag." },
      {
        q: "What should I wear golfing in the wind?",
        a: "Fitted layers that don't flap, and a vest. Our wind golf guide covers it.",
        link: { text: "wind golf guide", href: "/guides/what-to-wear/golf-in-the-wind" },
      },
    ],
    related: [
      W("golf-in-the-wind", "What to wear golfing in the wind"),
      D("bandon-dunes", "Bandon Dunes dress code"),
      D("tpc-sawgrass", "TPC Sawgrass dress code"),
      D("harbour-town", "Harbour Town dress code"),
      HUB, SHOP_VESTS,
    ],
    updatedOn: UPDATED,
  },

  /* ---------------------------------------------------------------- */
  {
    kind: "weather",
    slug: "golf-in-the-wind",
    path: "/guides/what-to-wear/golf-in-the-wind",
    title: "What to Wear Golfing in the Wind | Mully",
    description:
      "What to wear golfing in the wind: fitted layers that don't flap, a polo, a quarter-zip, a vest and pants. Plus a fitted cap and a wind shirt for gusty days.",
    h1: "What to Wear Golfing in the Wind",
    label: "Wind",
    answer:
      "In the wind, wear fitted layers that don't flap: a polo, a quarter-zip over it and a vest on top, with pants. Wind makes the air feel colder, so dress one layer warmer than the forecast. On a gusty day, a wind shirt and a fitted cap help.",
    sources: [],
    band: {
      label: "Wind",
      items: [
        { heading: "A breezy day", text: "The flag is moving but not snapping. A vest over a quarter-zip keeps your core warm and nothing flaps on the backswing." },
        { heading: "A gusty day", text: "The flag is straight out. Add a wind shirt from your own kit and a fitted cap or beanie, and keep every layer close to the body." },
      ],
    },
    sections: [
      {
        heading: "The layer logic",
        paragraphs: [
          "Fit first: loose sleeves and hems catch the wind and distract on the backswing. Pick fitted layers.",
          "Base: a polo, long-sleeve if it's cool.",
          "Mid: a quarter-zip, zipped up.",
          "Outer: a vest. It covers your core and leaves your arms free. On a gusty day, a wind shirt goes over the top.",
          "Head: a fitted cap that stays on, or a beanie if it's cold.",
        ],
      },
      {
        heading: "The full system",
        paragraphs: [
          SYSTEM_PARA,
          "For breezy spring rounds that start cold and finish warm, our guide to [what to wear golfing in spring](/blog/what-to-wear-golfing-in-spring) puts the wind, rain and clubhouse layers in one place.",
        ],
      },
    ],
    outfit: {
      heading: "A windy round outfit, in stock now",
      intro: "One piece per layer. Cards show only pieces in stock today.",
      slots: [POLO, ZIP, VEST, PANTS],
    },
    faqs: [
      { q: "What should I wear golfing in the wind?", a: "Fitted layers: a polo, a quarter-zip and a vest, with pants. Add a wind shirt on a gusty day." },
      { q: "Why does wind make golf feel so cold?", a: "Moving air pulls heat away from the body faster, so a breezy 55 can feel like 45. Dress one layer warmer than the forecast." },
      { q: "Vest or jacket in the wind?", a: "A vest for a breeze, since it keeps your arms free. On a gusty or wet day, a wind shirt or jacket over it." },
      {
        q: "What should I wear golfing in the rain?",
        a: "Quick-drying layers, a water-repellent vest for light rain and full rain gear for steady rain. Our rain golf guide covers it.",
        link: { text: "rain golf guide", href: "/guides/what-to-wear/golf-in-the-rain" },
      },
    ],
    related: [
      W("golf-in-the-rain", "What to wear golfing in the rain"),
      D("bandon-dunes", "Bandon Dunes dress code"),
      D("pebble-beach", "Pebble Beach dress code"),
      D("kiawah-island", "Kiawah Island dress code"),
      HUB, SHOP_VESTS,
    ],
    updatedOn: UPDATED,
  },
];
