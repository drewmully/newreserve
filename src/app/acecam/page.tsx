import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getCollectionProducts, type ShopifyProduct } from "@/lib/shopify";
import { buildColorCards } from "@/lib/shopColorCards";
import { inStockFirst, isCardInStock } from "@/lib/shopCategoryPages";
import { ShopPageShell } from "../shop/components/ShopPageShell";
import { ShopProductCard } from "../shop/components/ShopProductCard";
import { ScrollToTop } from "../shop/components/ScrollToTop";
import "./acecam.css";

// Partner preview for AceCam Golf. Live catalog, sample balance, no card applied.
// Kept out of search and the sitemap until the partnership is live.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Shop Mully with your AceCam balance | Mully",
  description: "AceCam players: spend your AceCam balance on golf apparel and gear at Mully.",
  robots: { index: false, follow: false },
};

/** Sample balance shown in the preview. The live page reads the player's real card. */
const SAMPLE_BALANCE = 100;
const MAX_PIECES = 24;
const FEATURES = [
  {
    key: "mullybox",
    href: "/mullybox",
    img: "/home-bf/mullybox-art.webp",
    alt: "Mullybox 2.0 game art: a sunset golf course with a city skyline",
    kicker: "Mullybox 2.0",
    title: "Open a mystery box",
    copy: "Open a box on your phone and see what you got, right there. Your card works as box credit.",
    cta: "Open a Mullybox",
  },
  {
    key: "reserve",
    href: "/subscription",
    img: "/real/gift-season-card.webp",
    alt: "Golf polos and a quarter zip, the kind of pieces a Reserve season brings",
    kicker: "Mully Reserve",
    title: "A stylist picks for you",
    copy: "Golf apparel picked in your sizes each season. Your card covers your first box.",
    cta: "Start Reserve",
  },
] as const;

const EXCLUDED_TYPES = new Set(["gift", "gift card", "subscription"]);

async function loadPicks(): Promise<ShopifyProduct[]> {
  try {
    const all = await getCollectionProducts("shop-all");
    return all.filter((p) => !EXCLUDED_TYPES.has((p.collection || "").toLowerCase()));
  } catch (err) {
    console.error("[acecam] catalog unavailable", err);
    return [];
  }
}

export default async function AceCamPage() {
  const products = await loadPicks();
  const cards = inStockFirst(buildColorCards(products), isCardInStock)
    .filter(isCardInStock)
    .slice(0, MAX_PIECES - FEATURES.length);

  return (
    <ShopPageShell className="acecam">
      <ScrollToTop />
      <main className="shop-page-main acecam-main">
        <p className="acecam-preview" role="note">
          Preview for AceCam. The balance below is a sample, and no card is applied.
        </p>
        <section className="acecam-hero" aria-labelledby="acecam-h1">
          <div className="acecam-hero__copy">
            <p className="acecam-kicker">
              <Image src="/partners/acecam-logo.png" alt="AceCam Golf" width={22} height={22} />
              For AceCam players
            </p>
            <h1 id="acecam-h1">Your AceCam balance is ready to spend.</h1>
            <p className="acecam-lede">
              It&apos;s already applied to your bag. Pick what you want. Anything you don&apos;t spend stays on your card for next time.
            </p>
          </div>
          <div className="acecam-card" aria-label="Sample AceCam balance">
            <span className="acecam-card__label">Mully card from AceCam</span>
            <span className="acecam-card__amount">${SAMPLE_BALANCE.toFixed(2)}</span>
            <span className="acecam-card__note">Applied automatically at checkout</span>
          </div>
        </section>

        <ol className="acecam-steps" aria-label="How it works">
          <li><b>1</b><span>Choose an amount in the AceCam app.</span></li>
          <li><b>2</b><span>Land here with your Mully card already in your bag.</span></li>
          <li><b>3</b><span>Check out. Whatever&apos;s left stays on the card.</span></li>
        </ol>

        <h2 className="acecam-h2">Spend it your way</h2>
        {cards.length > 0 ? (
          <div className="shop-catalog-grid">
            {FEATURES.map((f) => (
              <Link key={f.key} href={f.href} className="acecam-feature" data-acecam-feature={f.key}>
                <span className="acecam-feature__media">
                  <Image src={f.img} alt={f.alt} fill sizes="(max-width: 900px) 50vw, 25vw" />
                </span>
                <span className="acecam-feature__body">
                  <span className="acecam-feature__kicker">{f.kicker}</span>
                  <span className="acecam-feature__title">{f.title}</span>
                  <span className="acecam-feature__copy">{f.copy}</span>
                  <span className="acecam-feature__cta">{f.cta} →</span>
                </span>
              </Link>
            ))}
            {cards.map((card) => <ShopProductCard key={card.displayKey} product={card} accent="#4A3528" />)}
          </div>
        ) : (
          <p className="py-16">New pieces are on their way. <Link href="/shop" className="shop-text-link">Explore the shop</Link></p>
        )}

        <section className="acecam-faq" aria-labelledby="acecam-faq">
          <h2 id="acecam-faq" className="acecam-h2">Questions</h2>
          <details><summary>Where can I use my card?</summary><p>Anywhere on mymully.com, for apparel and gear. It works like any Mully gift card.</p></details>
          <details><summary>What if I don&apos;t spend it all?</summary><p>The rest stays on your card. We also email the card to you so it&apos;s easy to find later.</p></details>
          <details><summary>Can I return something?</summary><p>Yes. Mully&apos;s normal <Link href="/policies/refund" className="shop-text-link">return policy</Link> applies.</p></details>
          <details><summary>Can I move it back to my AceCam balance?</summary><p>No. Converting your balance to a Mully card is final.</p></details>
        </section>
      </main>
    </ShopPageShell>
  );
}
