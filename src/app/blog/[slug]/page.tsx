/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { notFound } from "next/navigation";
import { getPostBySlug, getRelatedPosts } from "../posts";
import { ShopPageShell } from "../../shop/components/ShopPageShell";
import { applyAddenda, BLOG_POST_OVERRIDES, postTitleFor } from "@/lib/blogAddenda";
import { Mullybox2Panel } from "../Mullybox2Panel";
import { MullyboxNudge } from "../../components/MullyboxPromo";
import { InlineText } from "../InlineText";
import { GiftSeasonLink } from "../GiftSeasonLink";
import { canonical } from "@/lib/seo";
import { BLOG_COMMERCE, dropsRestockingCards, endCopyFor, endIntentFor, isGiftLead, isGiftPage, isNewSeasonLead, isShopPage, primaryMoneyPage, productHandlesFor, splitRows, splitRowsNoRepeat, withoutRestocking } from "@/lib/blogCommerce";
import { letterMoneyPage } from "@/lib/letterIssues";
import { ANSWER_BOX_ID, EndPanel, LetterEndCard, ProductRow, ReserveAnswerBox, ReserveMid, ShortAnswerBox, getBlogCommerceProducts } from "../commerce/BlogCommerce";
import { BlogStickyCta } from "../commerce/BlogStickyCta";
import { BlogCommerceProvider } from "../commerce/BlogCommerceClient";
import { serializeJsonLd } from "@/lib/safeJsonLd";
import { faqPageJsonLd, faqsFor } from "@/lib/blogFaq";
import { isLetter, LETTER_COLLECTION, letterArticleJsonLd, sentLine } from "@/lib/newsletterCollection";
import { LetterSignup } from "../LetterSignup";
import { BlogComparisonTable } from "../BlogComparisonTable";
import { BlogFaq } from "../BlogFaq";
import { blogArticleJsonLd } from "@/lib/blogJsonLd";

export const dynamic = "force-dynamic";
interface Props { params: Promise<{ slug: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await getPostBySlug((await params).slug);
  if (!found) return {};
  const post = { ...found, ...BLOG_POST_OVERRIDES[found.slug], title: postTitleFor(found.slug, found.title) };
  const letter = isLetter(post);
  return { title: `${post.title} | ${letter ? "The Mully Letter" : "Mully Journal"}`, description: post.excerpt, alternates: canonical(`/blog/${post.slug}`),
    openGraph: { title: post.title, description: post.excerpt, type: "article", images: [{ url: post.image, alt: post.imageAlt }],
      ...(letter && post.publishedAt ? { publishedTime: post.publishedAt } : {}) } };
}
export default async function BlogPostPage({ params, searchParams }: Props) {
  const { slug } = await params;
  // ?gift_season=1 previews the seasonal gift link outside Nov 15 to Dec 24.
  const query = await searchParams;
  const forceGiftSeason = query?.gift_season === "1";
  // ?gift_lead=1 previews the gift lead (see isGiftLead) on any day;
  // ?gift_lead=0 previews each post's own money page while it runs.
  const giftLead = query?.gift_lead === "1" || (query?.gift_lead !== "0" && isGiftLead());
  // s38: ?new_season_lead=1 previews the new-season lead (see isNewSeasonLead)
  // on any day; ?new_season_lead=0 previews each post's own money page while it runs.
  const newSeasonLead = query?.new_season_lead === "1" || (query?.new_season_lead !== "0" && isNewSeasonLead());
  const found = await getPostBySlug(slug);
  if (!found) notFound();
  const post = { ...found, ...BLOG_POST_OVERRIDES[found.slug], title: postTitleFor(found.slug, found.title) };
  const sections = applyAddenda(post.slug, post.sections);
  // Blog commerce: product rows and one primary next step to a money page (server-rendered).
  const commerce = BLOG_COMMERCE[post.slug];
  // The Mully Letter: newsletter issues get a send-date line, Article JSON-LD and a signup block.
  const letter = isLetter(post);
  const locked = Boolean(commerce?.locked);
  const leading = giftLead && !locked;
  const ownPage = letter ? letterMoneyPage(post.slug) : endIntentFor(post.slug, post.category, commerce);
  const moneyPage = primaryMoneyPage(ownPage, { giftLead, newSeasonLead, locked });
  const endCopy = endCopyFor(moneyPage, locked);
  const endAfterRow = !letter && isShopPage(moneyPage);
  const [related, products] = await Promise.all([
    getRelatedPosts(slug),
    getBlogCommerceProducts(productHandlesFor(sections, commerce)),
  ]);
  // ?gift_cutoff=1 previews the post-cutoff gift-post rows (no Restocking cards).
  const dropRestocking = dropsRestockingCards(ownPage, new Date(), query?.gift_cutoff === "1");
  const kept = withoutRestocking(products, dropRestocking);
  // After the gift cutoff the bottom row never repeats top-row cards (hidden if nothing new).
  const rows = dropRestocking ? splitRowsNoRepeat(kept) : splitRows(kept);
  const sent = letter ? sentLine(post.publishedAt) : null;
  // s20: answer box + sticky mobile bar, only where configured and the post has an answer.
  const answer = !letter && commerce?.reserveAnswer ? post.answer : undefined;
  // s40: posts with an `answer` override but no Reserve answer box show it as a plain short answer.
  const shortAnswer = !letter && !commerce?.reserveAnswer ? post.answer : undefined;
  // One FAQPage per post: section Q&As (blog_posts.sections) plus the coded override FAQ.
  const faqLd = faqPageJsonLd([...faqsFor(sections), ...(post.faq?.items ?? []).map(f => ({ question: f.q, answer: f.a }))]);
  return <ShopPageShell>
    <BlogCommerceProvider slug={post.slug} template="blog" giftLead={leading}>
    <main className="shop-page-main">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(letter ? letterArticleJsonLd(post) : blogArticleJsonLd(post)) }} />
      {faqLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqLd) }} />}
      <article className="shop-article">
        {letter
          ? <Link href={LETTER_COLLECTION.path} className="shop-text-link text-xs">← {LETTER_COLLECTION.name}</Link>
          : <Link href="/blog" className="shop-text-link text-xs">← The Journal</Link>}
        <header className="shop-page-heading">
          <div className="shop-journal-meta mb-4"><span>{post.category}</span><span>{post.date}</span><span>{post.readTime}</span>{post.dateModified && <span>Updated {new Date(`${post.dateModified}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}</span>}</div>
          <h1>{post.title}</h1><p>{post.excerpt}</p>
          {sent && <p className="text-xs">{sent}</p>}
        </header>
        <img className="shop-article-image" src={post.image} alt={post.imageAlt} width={960} height={640} fetchPriority="high" />
        <div className="shop-article-copy">
          <p>{post.intro}</p>
          {answer && <ReserveAnswerBox heading={answer.heading} paragraphs={answer.paragraphs} />}
          {shortAnswer && <ShortAnswerBox heading={shortAnswer.heading} paragraphs={shortAnswer.paragraphs} />}
          {post.highlights.length > 0 && <aside className="shop-article-highlights" aria-label="Key points">
            <ul>{post.highlights.map(point => <li key={point}>{point}</li>)}</ul>
          </aside>}
          {post.comparison && <BlogComparisonTable comparison={post.comparison} />}
          {letter && <LetterSignup placement="inline" />}
          <ProductRow products={rows.top} block="product_row_top" size="compact" />
          {sections.map((section, i) => <Fragment key={section.heading || i}>
            <section>
              {section.heading && <h2>{section.heading}</h2>}
              {section.image && section.image !== post.image && <figure className="my-6">
                <img className="shop-article-image" src={section.image} alt={section.imageAlt ?? ""} width={960} height={640} loading="lazy" />
                {section.caption && <figcaption className="mt-2 text-xs text-charcoal/60">{section.caption}</figcaption>}
              </figure>}
              {section.paragraphs.map(p => <p key={p}><InlineText text={p} /></p>)}
              {section.quote && <blockquote className="shop-article-pullquote my-8 border-l-2 border-forest pl-5 font-serif text-2xl leading-snug text-forest md:text-[28px]">{section.quote}</blockquote>}
              {section.panel === "mullybox-2" && <Mullybox2Panel />}
              {section.faq && section.faq.length > 0 && <dl className="shop-article-faq">
                {section.faq.map(f => <div key={f.question} className="mt-6">
                  <dt className="font-serif text-xl text-forest">{f.question}</dt>
                  <dd className="mt-2"><InlineText text={f.answer} /></dd>
                </div>)}
              </dl>}
            </section>
            {i === 1 && commerce?.reserveMid && <ReserveMid />}
          </Fragment>)}
          {post.faq && <BlogFaq heading={post.faq.heading} items={post.faq.items} />}
          <div className="shop-article-highlights"><p><InlineText text={post.closing} /></p></div>
          {post.endLinks && <p className="shop-article-end-links"><InlineText text={post.endLinks} /></p>}
          {letter
            ? <LetterEndCard copy={endCopy} />
            : !endAfterRow && <EndPanel copy={endCopy} placement="end_before_row" />}
        </div>
        <ProductRow products={rows.bottom} block="product_row_bottom" size="full" />
        {endAfterRow && <EndPanel copy={endCopy} placement="end_after_row" />}
        {/* The seasonal gift guide link is dropped when the primary step is already a gift page. */}
        {(locked || !isGiftPage(moneyPage)) && <GiftSeasonLink force={forceGiftSeason} />}
        {/* Quiet Mullybox 2.0 nudge at the end of every post that does not already carry the full panel. */}
        {!sections.some(sec => sec.panel === "mullybox-2") && <MullyboxNudge placement="blog" className="mt-10" />}
      </article>
      {answer && <BlogStickyCta anchorId={ANSWER_BOX_ID} />}
      {related.length > 0 && <section className="mt-16" aria-labelledby="more-stories">
        <h2 id="more-stories" className="font-serif text-3xl mb-8">More from the Journal</h2>
        <div className="shop-journal-grid">{related.map(item => <Link className="shop-journal-card" href={`/blog/${item.slug}`} key={item.slug}>
          <img src={item.image} alt={item.imageAlt} width={600} height={400} loading="lazy" />
          <div className="shop-journal-meta"><span>{item.category}</span><span>{item.readTime}</span></div>
          <h3>{item.title}</h3>
        </Link>)}</div>
      </section>}
    </main>
    </BlogCommerceProvider>
  </ShopPageShell>;
}
