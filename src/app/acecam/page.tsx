/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getCollectionProducts, type ShopifyProduct } from "@/lib/shopify";
import { buildColorCards } from "@/lib/shopColorCards";
import { inStockFirst, isCardInStock } from "@/lib/shopCategoryPages";
import { ShopPageShell } from "../shop/components/ShopPageShell";
import { ShopProductCard } from "../shop/components/ShopProductCard";
import { MULLYBOX_HREF, MULLYBOX_PRIZES } from "@/lib/mullyboxPromo";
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
/** Feature cards mixed into the grid at these positions (0-based). */
const FEATURE_SLOTS = { mullybox: 1, reserve: 3 } as const;
const FEATURE_COUNT = Object.keys(FEATURE_SLOTS).length;

/** Mullybox 2.0, same visual as the homepage hero card, at product-card size. */
function MullyboxCard() {
  return (
    <div className="shop-product-card acecam-feature group flex flex-col" data-acecam-feature="mullybox">
      <a href={MULLYBOX_HREF} className="shop-product-card__image acecam-feature__media acecam-feature__media--mb block" tabIndex={-1} aria-hidden="true">
        <img className="acecam-feature__art" src="/real/tile-gear.webp" alt="" width={960} height={600} loading="lazy" />
        <span className="acecam-feature__tag acecam-feature__tag--mb">New</span>
        <span className="acecam-feature__fan">
          {MULLYBOX_PRIZES.map((p) => <img key={p.src} src={p.src} alt="" width={400} height={400} loading="lazy" />)}
        </span>
      </a>
      <a href={MULLYBOX_HREF} className="block">
        <p className="shop-product-card__brand">Mullybox 2.0</p>
        <h3>Mystery box, opened on your phone</h3>
        <p className="shop-product-card__color">Prizes shown are examples</p>
        <div className="shop-product-card__price"><span className="text-sm font-semibold acecam-feature__price">Use your card as box credit</span></div>
      </a>
    </div>
  );
}

/** Mully Reserve, styled as a product card. */
function ReserveCard() {
  return (
    <div className="shop-product-card acecam-feature group flex flex-col" data-acecam-feature="reserve">
      <Link href="/subscription" className="shop-product-card__image acecam-feature__media block" tabIndex={-1} aria-hidden="true">
        <Image src="/real/gift-season-card.webp" alt="" fill sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw" className="shop-product-card__photo--cover object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
        <span className="acecam-feature__tag">Picked for you</span>
      </Link>
      <Link href="/subscription" className="block">
        <p className="shop-product-card__brand">Mully Reserve</p>
        <h3>A stylist picks each season, in your sizes</h3>
        <p className="shop-product-card__color">Golf apparel, delivered each season</p>
        <div className="shop-product-card__price"><span className="text-sm font-semibold acecam-feature__price">Your card goes toward your first box</span></div>
      </Link>
    </div>
  );
}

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
    .slice(0, MAX_PIECES - FEATURE_COUNT);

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
            {cards.flatMap((card, i) => {
              const out = [<ShopProductCard key={card.displayKey} product={card} accent="#4A3528" />];
              if (i + 1 === FEATURE_SLOTS.mullybox) out.push(<MullyboxCard key="feature-mullybox" />);
              if (i + 2 === FEATURE_SLOTS.reserve) out.push(<ReserveCard key="feature-reserve" />);
              return out;
            })}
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
