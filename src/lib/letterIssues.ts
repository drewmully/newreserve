/**
 * Code-level collection config for The Mully Letter (/blog/letters).
 *
 * `blog_posts.category` has a check constraint limited to the six Journal
 * categories, so issues are stored as ordinary rows with
 * `category = LETTER_STORED_CATEGORY` and belong to the collection because
 * their slug is listed here. The site shows them as "The Mully Letter".
 *
 * scripts/newsletter-to-post.ts appends new slugs. A slug listed here only
 * appears once its row is inserted with status "published", so a
 * ready-to-publish issue can be listed before it sends.
 */
import type { MoneyPage } from "./blogCommerce";

export const LETTER_STORED_CATEGORY = "The Craft" as const;

export const LETTER_ISSUE_SLUGS: readonly string[] = [
  "fall-ball-sloat-leaf-rule-greywalls-november-2026",
  "this-past-week-in-golf-november-8-2026",
  "holiday-golf-gift-guide-mully-edit-november-2026",
  "this-past-week-in-golf-november-15-2026",
  "gift-a-season-golf-gifts-augusta-thanksgiving-november-2026",
  "why-were-skipping-black-friday-november-2026",
];

/**
 * Each issue's one primary next step: the money page that best matches its
 * lead story. It leads the end card, with "Get the Mully Letter" as the
 * secondary action. Issues not listed here fall back to Mully Reserve, and
 * every issue leads with Gift a Season from Dec 17 (see GIFT_LEAD).
 */
export const LETTER_MONEY_PAGE: Readonly<Record<string, MoneyPage>> = {
  // Lead: SLOAT arrives at Mully (polos, fleece, crewneck).
  "fall-ball-sloat-leaf-rule-greywalls-november-2026": "tops",
  // Lead: tour and course news, no product angle.
  "this-past-week-in-golf-november-8-2026": "reserve",
  // Lead: the holiday gift guide by price.
  "holiday-golf-gift-guide-mully-edit-november-2026": "gifts",
  // Lead: how to play the frost delay, the outer layer.
  "this-past-week-in-golf-november-15-2026": "outerwear",
  // Lead: Gift a Season.
  "gift-a-season-golf-gifts-augusta-thanksgiving-november-2026": "gift-season",
  // Lead: skipping Black Friday; the p.s. points to Gift a Season.
  "why-were-skipping-black-friday-november-2026": "gift-season",
};

export function letterMoneyPage(slug: string): MoneyPage {
  return LETTER_MONEY_PAGE[slug] ?? "reserve";
}
