/**
 * Server pieces of blog commerce v1: live Shopify product fetch plus the
 * product rows, Reserve blocks and end-of-post block. Every block renders
 * server-side inside a BlogCommerceSlot, which only adds view and click
 * tracking.
 */
import Link from "next/link";
import { InlineText } from "../InlineText";
import { getProductByHandle, type ShopifyProduct } from "@/lib/shopify";
import { ShopProductCard } from "../../shop/components/ShopProductCard";
import {
  RESERVE_ANSWER_CTA,
  RESERVE_MID_COPY,
  ROW_COPY,
  type BlogCommerceBlock,
  type CtaCopy,
} from "@/lib/blogCommerce";
import { LETTER_SUBSCRIBE } from "@/lib/newsletterCollection";
import { BlogCommerceSlot } from "./BlogCommerceClient";
import "./blog-commerce.css";

const FETCH_TIMEOUT_MS = 2500;

/** Not sold out: at least one variant can be bought (preorder sizes show the card's restocking note). */
function inStock(p: ShopifyProduct): boolean {
  return p.price > 0 && Boolean(p.images[0]) && p.variants.some(v => v.availableForSale);
}

/**
 * Live products for the given handles, in order, sold-out ones removed.
 * Any failure or a slow Storefront API returns [] so the post still renders.
 */
export async function getBlogCommerceProducts(handles: string[]): Promise<ShopifyProduct[]> {
  if (handles.length === 0) return [];
  const work = Promise.allSettled(handles.map(h => getProductByHandle(h))).then(results =>
    results.flatMap(r => (r.status === "fulfilled" && r.value && inStock(r.value) ? [r.value] : [])),
  );
  const timeout = new Promise<ShopifyProduct[]>(resolve => setTimeout(() => resolve([]), FETCH_TIMEOUT_MS));
  try {
    return await Promise.race([work, timeout]);
  } catch {
    return [];
  }
}

export function ProductRow({
  products,
  block,
  size,
}: {
  products: ShopifyProduct[];
  block: Extract<BlogCommerceBlock, "product_row_top" | "product_row_bottom">;
  size: "compact" | "full";
}) {
  if (products.length === 0) return null;
  const compact = size === "compact";
  return (
    <BlogCommerceSlot block={block} targetPath="/shop" productHandles={products.map(p => p.slug)}>
      <section className={`bc-row ${compact ? "bc-row--compact" : "bc-row--full"}`} aria-label={compact ? ROW_COPY.top : ROW_COPY.bottom}>
        {compact
          ? <p className="bc-eyebrow">{ROW_COPY.top}</p>
          : <h2 className="bc-row__title">{ROW_COPY.bottom}</h2>}
        <div className="bc-row__grid" data-count={products.length}>
          {products.map(p => <ShopProductCard key={p.slug} product={p} />)}
        </div>
      </section>
    </BlogCommerceSlot>
  );
}

function CtaPanel({ copy, tone }: { copy: CtaCopy; tone: "mid" | "end" }) {
  return (
    <aside className={`bc-panel bc-panel--${tone}`} aria-label={copy.eyebrow}>
      <p className="bc-eyebrow">{copy.eyebrow}</p>
      <h2 className="bc-panel__title">{copy.heading}</h2>
      <p className="bc-panel__body">{copy.body}</p>
      <Link className="bc-panel__cta" href={copy.href}>{copy.cta} →</Link>
    </aside>
  );
}

/**
 * Quotable answer box after the intro (s20): a labelled section with plain
 * sentences and one Reserve button. `id` is the anchor the sticky mobile bar
 * waits to scroll past.
 */
export const ANSWER_BOX_ID = "short-answer";

export function ReserveAnswerBox({ heading, paragraphs }: { heading: string; paragraphs: string[] }) {
  return (
    <BlogCommerceSlot block="reserve_answer" placement="answer_box" targetPath={RESERVE_ANSWER_CTA.href}>
      <section id={ANSWER_BOX_ID} className="bc-answer" aria-labelledby={`${ANSWER_BOX_ID}-title`}>
        <h2 id={`${ANSWER_BOX_ID}-title`} className="bc-answer__title">{heading}</h2>
        {paragraphs.map(p => <p key={p} className="bc-answer__body">{p}</p>)}
        <Link className="bc-panel__cta" href={RESERVE_ANSWER_CTA.href}>{RESERVE_ANSWER_CTA.cta} →</Link>
      </section>
    </BlogCommerceSlot>
  );
}

/**
 * s40: plain short-answer block (no CTA, no tracking) for posts that carry an
 * `answer` override but not the s20 Reserve answer box. Same look as the
 * answer box so answer engines and readers get the quotable summary up top.
 */
export function ShortAnswerBox({ heading, paragraphs }: { heading: string; paragraphs: string[] }) {
  return (
    <section className="bc-answer" aria-labelledby="short-answer-title">
      <h2 id="short-answer-title" className="bc-answer__title">{heading}</h2>
      {paragraphs.map(p => <p key={p} className="bc-answer__body"><InlineText text={p} /></p>)}
    </section>
  );
}

export function ReserveMid() {
  return (
    <BlogCommerceSlot block="reserve_mid" placement="mid_post" targetPath={RESERVE_MID_COPY.href}>
      <CtaPanel copy={RESERVE_MID_COPY} tone="mid" />
    </BlogCommerceSlot>
  );
}

/** Where the primary end block sits: before or after the bottom product row. */
export type EndPlacement = "end_before_row" | "end_after_row";

/**
 * The post's one primary next step: a panel linking to its money page
 * (Reserve, Gift a Season, the gift guide or a shop category).
 */
export function EndPanel({ copy, placement }: { copy: CtaCopy; placement: EndPlacement }) {
  return (
    <BlogCommerceSlot block="end_block" placement={placement} targetPath={copy.href}>
      <CtaPanel copy={copy} tone="end" />
    </BlogCommerceSlot>
  );
}

/**
 * Mully Letter end card: the issue's money page is the primary action and
 * "Get the Mully Letter" is the secondary one. Each half is tracked on its
 * own (end_block and letter_signup, both placement "letter_end_card").
 */
export function LetterEndCard({ copy }: { copy: CtaCopy }) {
  return (
    <aside className="bc-panel bc-panel--end bc-letter-end" aria-label={copy.eyebrow}>
      <BlogCommerceSlot block="end_block" placement="letter_end_card" targetPath={copy.href}>
        <p className="bc-eyebrow">{copy.eyebrow}</p>
        <h2 className="bc-panel__title">{copy.heading}</h2>
        <p className="bc-panel__body">{copy.body}</p>
        <Link className="bc-panel__cta" href={copy.href}>{copy.cta} →</Link>
      </BlogCommerceSlot>
      <BlogCommerceSlot block="letter_signup" placement="letter_end_card" targetPath={LETTER_SUBSCRIBE.href} className="bc-letter-end__secondary">
        <p>{LETTER_SUBSCRIBE.heading} <Link className="shop-text-link" href={LETTER_SUBSCRIBE.href}>{LETTER_SUBSCRIBE.cta} →</Link></p>
      </BlogCommerceSlot>
    </aside>
  );
}
