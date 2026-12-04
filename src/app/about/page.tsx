/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ShopPageShell } from "../shop/components/ShopPageShell";
import { canonical } from "@/lib/seo";
import "./about.css";

const SITE = "https://www.mymully.com";

export const metadata = {
  title: "About Mully | Golf Apparel and Mully Reserve",
  description: "Mully selects golf apparel and gear from premium brands, and runs Mully Reserve, a quarterly styling subscription. Built in Detroit.",
  alternates: canonical("/about"),
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  "@id": `${SITE}/about#webpage`,
  url: `${SITE}/about`,
  name: "About Mully",
  description: metadata.description,
  isPartOf: { "@id": `${SITE}/#website` },
  about: { "@id": `${SITE}/#organization` },
  mainEntity: { "@id": `${SITE}/#organization` },
};

const team = [
  { name: "Drew", img: "/founders/drew.webp", line: "A venture investor who spent his career spotting what is worth building, and now aims the same eye at what is worth wearing.", meta: "12 handicap, 20 years playing" },
  { name: "Jack", img: "/founders/jack.webp", line: "Ran large-scale digital operations, so every Reserve ships right and fits right.", meta: "7 handicap, 20 years playing" },
  { name: "Martine", img: "/founders/martine.webp", line: "Curates every Reserve edit.", meta: "Mully stylist" },
];

export default function AboutPage() {
  return <ShopPageShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    <main className="shop-page-main about">
      <section className="about__hero">
        <div className="about__heroText">
          <p className="about__kick">About Mully</p>
          <h1>Better golf clothes, picked by people who play.</h1>
          <p className="about__lede">Mully is a golf apparel and gear shop, and the team behind Mully Reserve. Every piece we carry is selected by Mully, from brands worth knowing like Greyson, Rhone, Quiet Golf, Field Day and Penfold. Mully, formerly Mullybox, is built in Detroit.</p>
        </div>
        <img className="about__heroImg" src="/lp/discover/Unboxing-7.jpg" alt="A Mully Reserve opened to show a leather belt and golf accessories" width={1080} height={1080} fetchPriority="high" />
      </section>

      <section className="about__grid" aria-label="What Mully does">
        <article>
          <p className="about__k">The shop</p>
          <h2>Shop any time</h2>
          <p>Shop individual pieces, build an outfit, or browse the edit. You never need a membership to buy from Mully.</p>
          <Link className="about__btn" href="/shop">Shop Mully</Link>
        </article>
        <article>
          <p className="about__k">Quarterly styling</p>
          <h2>Mully Reserve</h2>
          <p>One curated shipment each season. Take a short style quiz on fit, sizing and the brands you already wear. A Mully stylist builds an edit of 4 to 6 pieces from 20+ premium brands, your sizing is confirmed before anything ships, and size exchanges are free.</p>
          <Link className="about__btn about__btn--primary" href="/subscription">See how Reserve works</Link>
        </article>
        <article>
          <p className="about__k">Gift subscription</p>
          <h2>Gift a Season</h2>
          <p>A one-time prepaid gift of Mully Reserve for 1, 2 or 4 seasons. Pick their usual sizes, they can update them before each season, and it never renews.</p>
          <Link className="about__btn" href="/lp/gift-season">Gift a Season</Link>
        </article>
      </section>

      <section className="about__team">
        <h2>Who is behind Mully</h2>
        <div className="about__people">
          {team.map(p => <figure key={p.name}>
            <img src={p.img} alt={p.name} width={320} height={320} loading="lazy" />
            <figcaption><strong>{p.name}</strong><span>{p.line}</span><em>{p.meta}</em></figcaption>
          </figure>)}
        </div>
      </section>

      <section className="about__contact">
        <h2>Get in touch</h2>
        <p>Mully Group, Inc., 555 Friendly St., Pontiac, MI 48341</p>
        <p><a href="mailto:info@mymully.com">info@mymully.com</a> · <Link href="/contact">Contact Mully</Link></p>
      </section>
    </main>
  </ShopPageShell>;
}
