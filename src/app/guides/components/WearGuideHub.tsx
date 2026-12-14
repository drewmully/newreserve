import type { Metadata } from "next";
import Link from "next/link";
import { canonical, SITE_URL } from "@/lib/seo";
import { serializeJsonLd } from "@/lib/safeJsonLd";
import { STYLIST_CTA, guidesOfKind, hubFor, hubJsonLd, type GuideKind } from "@/lib/wearGuides";
import { ShopPageShell } from "@/app/shop/components/ShopPageShell";
import { WearGuideTracker } from "./WearGuideTracker";
import "@/app/shop/components/shop-category-landing.css";
import "./wear-guides.css";

/** s34: the spring layering post, linked in context from the weather hub. */
export const SPRING_GUIDE_HREF = "/blog/what-to-wear-golfing-in-spring";

export function hubMetadata(kind: GuideKind): Metadata {
  const hub = hubFor(kind);
  return {
    title: { absolute: hub.title },
    description: hub.description,
    alternates: canonical(hub.path),
    openGraph: { title: hub.title, description: hub.description, url: `${SITE_URL}${hub.path}`, siteName: "Mully", type: "website" },
    twitter: { card: "summary", title: hub.title, description: hub.description },
  };
}

export function WearGuideHub({ kind }: { kind: GuideKind }) {
  const hub = hubFor(kind);
  const guides = guidesOfKind(kind);
  const other = hubFor(kind === "dress-code" ? "weather" : "dress-code");
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: hub.label, item: `${SITE_URL}${hub.path}` },
    ],
  };
  return (
    <ShopPageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(hubJsonLd(kind)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumb) }} />
      <main className="shop-page-main wear-guide" data-guide-hub={kind}>
        <WearGuideTracker slug={hub.path.split("/").pop()!} pageType="hub" productsShown={0}>
          <header className="wear-guide__header">
            <nav aria-label="Breadcrumb" className="shop-category__crumbs">
              <Link href="/">Home</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{hub.label}</span>
            </nav>
            <h1>{hub.h1}</h1>
            <div className="wear-guide__answer"><p>{hub.intro}</p></div>
            <Link href={STYLIST_CTA.href} className="wear-guide__cta" data-wear-cta="answer">{STYLIST_CTA.label}</Link>
          </header>
          <div className="wear-guide__hub-list">
            {guides.map((g) => (
              <Link key={g.path} href={g.path}>
                <h2>{g.h1}</h2>
                <p>{firstSentence(g.answer)}</p>
              </Link>
            ))}
          </div>
          {kind === "weather" && (
            <p className="wear-guide__hub-note mt-10" data-hub-spring-link>
              Spring weeks can swing from the 40s to the 70s. Our guide to{" "}
              <Link href={SPRING_GUIDE_HREF} className="shop-text-link">what to wear golfing in spring</Link>{" "}
              covers each temperature, plus wind and rain.
            </p>
          )}
          <nav className="shop-support-links wear-guide__related mt-12" aria-label="Related">
            <Link href={other.path} className="shop-text-link">{other.label} &rarr;</Link>
            <Link href="/blog/what-to-wear-private-golf-club-dress-code" className="shop-text-link">Private club? Read the unspoken rules &rarr;</Link>
          </nav>
          <p className="wear-guide__end" />
        </WearGuideTracker>
      </main>
    </ShopPageShell>
  );
}

/** Hub cards show only the first sentence of the answer. */
function firstSentence(text: string): string {
  const m = text.match(/^.+?\.(?=\s|$)/);
  return m ? m[0] : text;
}
