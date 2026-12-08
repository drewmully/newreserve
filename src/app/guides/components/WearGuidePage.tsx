import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { getCollectionProducts } from "@/lib/shopify";
import { buildColorCards, type ShopColorCard } from "@/lib/shopColorCards";
import { guideCardPhoto, verifiedProduct } from "@/lib/unverifiedImages";
import { canonical, SITE_URL } from "@/lib/seo";
import { serializeJsonLd } from "@/lib/safeJsonLd";
import {
  INLINE_LINK,
  STYLIST_CTA,
  STYLIST_PANEL,
  formatCheckedOn,
  guideArticleJsonLd,
  guideBreadcrumbJsonLd,
  guideFaqJsonLd,
  guideItemListJsonLd,
  hubFor,
  inStockProducts,
  latestCheckedOn,
  selectOutfit,
  sourceById,
  type GuideFaq,
  type OutfitPick,
  type SourceRef,
  type WearGuide,
} from "@/lib/wearGuides";
import { ShopPageShell } from "@/app/shop/components/ShopPageShell";
import { ShopProductCard } from "@/app/shop/components/ShopProductCard";
import { WearGuideTracker } from "./WearGuideTracker";
import "@/app/shop/components/shop-category-landing.css";
import "./wear-guides.css";

export function guideMetadata(guide: WearGuide): Metadata {
  return {
    title: { absolute: guide.title },
    description: guide.description,
    alternates: canonical(guide.path),
    openGraph: { title: guide.title, description: guide.description, url: `${SITE_URL}${guide.path}`, siteName: "Mully", type: "article" },
    twitter: { card: "summary", title: guide.title, description: guide.description },
  };
}

/** Live in-stock cards for each collection the guide's slots read from. */
async function loadOutfit(guide: WearGuide): Promise<OutfitPick<ShopColorCard>[]> {
  const handles = [...new Set(guide.outfit.slots.map((s) => s.collection))];
  const byCollection: Record<string, ShopColorCard[]> = {};
  await Promise.all(handles.map(async (h) => {
    try {
      // Guides only render verified photos (see unverifiedImages.ts).
      const products = inStockProducts(await getCollectionProducts(h)).map(verifiedProduct);
      byCollection[h] = buildColorCards(products).map(guideCardPhoto);
    } catch (err) {
      console.error(`[wear guide] ${guide.slug} collection ${h} unavailable`, err);
      byCollection[h] = [];
    }
  }));
  return selectOutfit(guide.outfit.slots, byCollection);
}

/** Paragraph text with [label](/path) internal links. */
function RichText({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE_LINK)) {
    out.push(text.slice(last, m.index));
    out.push(<Link key={m.index} href={m[2]} className="underline underline-offset-4">{m[1]}</Link>);
    last = (m.index ?? 0) + m[0].length;
  }
  out.push(text.slice(last));
  return <>{out}</>;
}

function FaqAnswer({ faq }: { faq: GuideFaq }) {
  const i = faq.link ? faq.a.indexOf(faq.link.text) : -1;
  if (!faq.link || i < 0) return <>{faq.a}</>;
  return <>{faq.a.slice(0, i)}<Link href={faq.link.href} className="underline underline-offset-4">{faq.link.text}</Link>{faq.a.slice(i + faq.link.text.length)}</>;
}

function SourceLink({ source }: { source: SourceRef }) {
  return (
    <a href={source.url} target="_blank" rel="nofollow noopener noreferrer" className="underline underline-offset-4">
      {source.label}
    </a>
  );
}

function PrimaryCta({ placement }: { placement: string }) {
  return (
    <Link href={STYLIST_CTA.href} className="wear-guide__cta" data-wear-cta={placement}>
      {STYLIST_CTA.label}
    </Link>
  );
}

export async function WearGuidePage({ guide }: { guide: WearGuide }) {
  const picks = await loadOutfit(guide);
  const hub = hubFor(guide.kind);
  const checkedOn = latestCheckedOn(guide);
  const primarySource = guide.sources[0];
  const shown = picks.map((p) => p.card);

  return (
    <ShopPageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(guideBreadcrumbJsonLd(guide)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(guideArticleJsonLd(guide)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(guideFaqJsonLd(guide)) }} />
      {guide.kind === "weather" && shown.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(guideItemListJsonLd(guide, shown)) }} />
      )}
      <main className="shop-page-main wear-guide" data-guide={guide.slug} data-guide-kind={guide.kind}>
        <WearGuideTracker slug={guide.slug} pageType={guide.kind} checkedOn={checkedOn} productsShown={shown.length}>
          <header className="wear-guide__header">
            <nav aria-label="Breadcrumb" className="shop-category__crumbs">
              <Link href="/">Home</Link>
              <span aria-hidden="true">/</span>
              <Link href={hub.path}>{hub.label}</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{guide.label}</span>
            </nav>
            <h1>{guide.h1}</h1>
            <div className="wear-guide__answer" data-testid="guide-answer">
              <p>{guide.answer}</p>
              {primarySource && checkedOn && (
                <p className="wear-guide__checked">
                  Checked on {formatCheckedOn(checkedOn)} at <SourceLink source={primarySource} />. Rules change, so confirm with the golf shop before your round.
                </p>
              )}
            </div>
            <PrimaryCta placement="answer" />
          </header>

          {guide.band && (
            <section className="wear-guide__band" aria-label={`${guide.band.label} on the course`}>
              {guide.band.items.map((item) => (
                <div key={item.heading}>
                  <h2>{item.heading}</h2>
                  <p>{item.text}</p>
                </div>
              ))}
            </section>
          )}

          {guide.rules && guide.rules.length > 0 && (
            <section className="wear-guide__rules" aria-labelledby="guide-rules">
              <h2 id="guide-rules">The rules, in the club&rsquo;s words</h2>
              <div className="wear-guide__table-wrap">
                <table>
                  <thead>
                    <tr><th scope="col">Area</th><th scope="col">Rule</th><th scope="col">Club&rsquo;s wording</th><th scope="col">Source</th></tr>
                  </thead>
                  <tbody>
                    {guide.rules.map((r, i) => {
                      const src = sourceById(guide, r.sourceId)!;
                      return (
                        <tr key={i}>
                          <th scope="row" data-label="Area">{r.area}</th>
                          <td data-label="Rule">{r.rule}</td>
                          <td data-label="Club's wording" >{r.strength.charAt(0).toUpperCase() + r.strength.slice(1)}</td>
                          <td data-label="Source"><SourceLink source={src} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {[...new Set(guide.rules.map((r) => r.sourceId))].map((id) => {
                const src = sourceById(guide, id)!;
                return (
                  <blockquote key={id} cite={src.url} className="wear-guide__quote">
                    <p>&ldquo;{src.quote}&rdquo;</p>
                    <footer><SourceLink source={src} />, checked on {formatCheckedOn(src.checkedOn)}</footer>
                  </blockquote>
                );
              })}
            </section>
          )}

          {guide.sections.map((s) => {
            const src = s.quoteSourceId ? sourceById(guide, s.quoteSourceId) : undefined;
            return (
              <section key={s.heading} className="wear-guide__section">
                <h2>{s.heading}</h2>
                <div>
                  {s.paragraphs.map((p) => <p key={p}><RichText text={p} /></p>)}
                  {src && (
                    <blockquote cite={src.url} className="wear-guide__quote">
                      <p>&ldquo;{src.quote}&rdquo;</p>
                      <footer><SourceLink source={src} />, checked on {formatCheckedOn(src.checkedOn)}</footer>
                    </blockquote>
                  )}
                </div>
              </section>
            );
          })}

          {picks.length > 0 && (
            <section className="wear-guide__outfit" aria-labelledby="guide-outfit" data-testid="guide-outfit">
              <h2 id="guide-outfit">{guide.outfit.heading}</h2>
              <p className="wear-guide__outfit-intro">{guide.outfit.intro}</p>
              <div className="shop-catalog-grid">
                {picks.map((p, i) => (
                  <div key={p.card.displayKey} data-wear-product={p.card.slug} data-wear-slot={p.slot.slot} data-wear-position={i + 1}>
                    <p className="wear-guide__slot">{p.slot.label}</p>
                    <ShopProductCard product={p.card} accent="#4A3528" />
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="wear-guide__stylist" aria-labelledby="guide-stylist">
            <h2 id="guide-stylist">{STYLIST_PANEL.heading}</h2>
            <p>{STYLIST_PANEL.body}</p>
            <PrimaryCta placement="after_outfit" />
          </section>

          <section className="wear-guide__faq" aria-labelledby="guide-faq">
            <h2 id="guide-faq">Questions</h2>
            <dl>
              {guide.faqs.map((f) => (
                <div key={f.q}>
                  <dt>{f.q}</dt>
                  <dd><FaqAnswer faq={f} /></dd>
                </div>
              ))}
            </dl>
          </section>

          <nav className="shop-support-links wear-guide__related" aria-label="Related">
            {guide.related.map((r) => <Link key={r.href} href={r.href} className="shop-text-link">{r.label} &rarr;</Link>)}
          </nav>

          <p className="wear-guide__end">
            Not sure what to pack? <Link href={STYLIST_CTA.href} data-wear-cta="end" className="underline underline-offset-4">{STYLIST_CTA.label}</Link>
          </p>
        </WearGuideTracker>
      </main>
    </ShopPageShell>
  );
}
