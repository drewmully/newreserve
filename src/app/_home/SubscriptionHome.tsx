/**
 * Subscription-forward homepage (Drew, 12/11/2026). One offer, one path:
 * hero, then an on-page builder (style, top size, waist, fit) that goes
 * straight to Shopify checkout for quarterly Reserve. No quiz gate; the full
 * style profile comes after payment. Header carries only Gift, Mullybox 2.0
 * and Log in. The shop stays at /shop but is not linked from here.
 *
 * Prices and products are read live from Shopify. Imagery is real only:
 * the open Reserve (Drew-confirmed photo, cut out), Loch-19 and packshots.
 */
import Image from "next/image";
import { getCollectionProducts, getReserveQuarterlyPrice, PRO_SHOP_COLLECTION_HANDLE, type ShopifyProduct } from "@/lib/shopify";
import { SHOPIFY_MEMBERSHIP_PLANS } from "@/lib/membershipConfig";
import { formatHeroPrice } from "@/lib/homeHero";
import { MULLYBOX_HREF } from "@/lib/mullyboxPromo";
import { HomeStickyCta } from "./HomeStickyCta";
import { HomeCtaTracker } from "./HomeCtaTracker";
import { ReserveBuilder } from "./ReserveBuilder";
import { giftHolidayState } from "@/lib/giftGuideDates";
import { SpringPreseason } from "@/components/spring/SpringPreseason";
import { isSpringPreseasonLive, springPreviewAllowed } from "@/lib/springPreseason";

const JOIN_HREF = "#build";
const GIFT_HREF = "/lp/gift-season";
const FEATURED_BRANDS = ["Rhone", "Olydoe", "Duck Head", "Quiet Golf"];

const fmt = (n: number) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);

function pickShowcase(products: ShopifyProduct[]): ShopifyProduct[] {
  const inStock = products.filter(
    (p) => p.images?.[0] && p.variants?.some((v) => v.availableForSale && !v.currentlyNotInStock) && p.price > 0,
  );
  // Round-robin across brands so the rail reads as a curated mix.
  const byBrand = new Map<string, ShopifyProduct[]>();
  for (const p of inStock) byBrand.set(p.brand, [...(byBrand.get(p.brand) ?? []), p]);
  const order = [...FEATURED_BRANDS.filter((b) => byBrand.has(b)), ...[...byBrand.keys()].filter((b) => !FEATURED_BRANDS.includes(b))];
  const out: ShopifyProduct[] = [];
  for (let round = 0; out.length < 8 && round < 4; round++) {
    for (const b of order) {
      const p = byBrand.get(b)?.[round];
      if (p && out.length < 8) out.push(p);
    }
  }
  return out;
}

export async function SubscriptionHome() {
  const member = SHOPIFY_MEMBERSHIP_PLANS.member;
  const [products, quarterly] = await Promise.all([
    getCollectionProducts(PRO_SHOP_COLLECTION_HANDLE).catch(() => [] as ShopifyProduct[]),
    getReserveQuarterlyPrice(member.merchandiseId, member.sellingPlanGid).catch(() => null),
  ]);
  const showcase = pickShowcase(products);
  const brandCount = new Set(showcase.map((p) => p.brand)).size;
  // Live quarterly Reserve price (Storefront selling plan). No fallback number.
  const price = formatHeroPrice(quarterly);

  return (
    <div className="min-h-screen bg-cream text-charcoal">
      <style>{`
        .sf-wrap{max-width:1180px;margin:0 auto;padding:0 20px}
        @media(min-width:768px){.sf-wrap{padding:0 40px}}
        .sf-hero{padding-top:16px}@media(min-width:768px){.sf-hero{padding-top:72px}}
        .sf-kicker{font-size:11px;letter-spacing:.3em;text-transform:uppercase;color:var(--color-sage);font-weight:500}
        .sf-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;background:var(--color-forest);color:#fff;font-size:13px;letter-spacing:.14em;text-transform:uppercase;font-weight:600;padding:18px 30px;border-radius:2px;transition:background .2s}
        .sf-btn:hover{background:var(--color-forest-dark)}
        .sf-card{background:#fff;border:1px solid rgba(17,17,17,.08)}
        .sf-rail{display:grid;grid-auto-flow:column;grid-auto-columns:62%;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px}
        .sf-rail>*{scroll-snap-align:start}
        @media(min-width:768px){.sf-rail{grid-auto-flow:row;grid-template-columns:repeat(4,1fr);overflow:visible}}
      `}</style>

      {/* Announcement: holiday only, retired from GIFT_CHRISTMAS_END (post and evergreen render nothing). */}
      <HomeGiftAnnouncement />

      {/* Header: three exits only */}
      <header className="bg-cream/95 backdrop-blur border-b border-obsidian/10 sticky top-0 z-40">
        <div className="sf-wrap flex items-center justify-between h-16">
          <a href="/" className="font-serif text-[26px] text-obsidian leading-none">mully.</a>
          <nav className="flex items-center gap-4 md:gap-8 text-[11px] md:text-[12px] tracking-[0.14em] md:tracking-[0.18em] uppercase text-obsidian">
            <a href={GIFT_HREF}>Gift</a>
            <a
              href={MULLYBOX_HREF}
              data-home-cta="nav_mullybox"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#ecc560] text-[#16112b] font-semibold px-3 md:px-4 py-1.5 md:py-2 hover:bg-[#e3b84a] transition-colors"
            >
              <span aria-hidden className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-[#16112b] opacity-60 animate-ping" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#16112b]" />
              </span>
              Mullybox 2.0
            </a>
            <a href="/login">Log in</a>
          </nav>
        </div>
      </header>

      {/* HERO: one offer, one action */}
      <section className="sf-wrap sf-hero pb-12 md:pb-20">
        <div className="grid md:grid-cols-[1fr_1.1fr] gap-5 md:gap-14 items-center">
          <div className="order-2 md:order-1">
            <div className="sf-kicker mb-4 hidden md:block">Mully Reserve</div>
            <h1 className="font-serif text-[34px] leading-[1.06] md:text-[60px] text-obsidian mb-4 md:mb-5">
              Your golf wardrobe, picked for you every season.
            </h1>
            <p className="text-[15px] md:text-[18px] leading-relaxed text-charcoal/75 mb-5 md:mb-7 max-w-[30rem]">
              A Mully stylist picks premium pieces from brands like Rhone, Olydoe, Duck Head and Quiet Golf, in your size, every 3 months.
            </p>
            <a href={JOIN_HREF} className="sf-btn w-full md:w-auto" data-home-cta="hero">
              Get your first Reserve
            </a>
            <p className="mt-4 text-[13px] text-charcoal/60">
              {price ? <><strong className="text-obsidian">{price}</strong> every 3 months · </> : null}
              4 to 6 pieces · Free size exchanges
            </p>
          </div>
          <div className="order-1 md:order-2 relative aspect-[904/742] w-[86%] md:w-full max-w-[560px] mx-auto">
            <Image
              src="/real/reserve-open-box.webp"
              alt="An open Mully Reserve with a Will Leather belt, striped polo, golf towel and accessories inside."
              fill
              priority
              sizes="(min-width:768px) 560px, 86vw"
              className="object-contain drop-shadow-[0_24px_30px_rgba(17,17,17,0.18)]"
            />
          </div>
        </div>
      </section>

      {/* BUILD: the one path. Three picks, then checkout. */}
      <section id="build" className="bg-white py-12 md:py-20 border-y border-obsidian/5 scroll-mt-20">
        <div className="sf-wrap grid md:grid-cols-[1.25fr_1fr] gap-8 md:gap-14 items-start">
          <ReserveBuilder price={price} />
          <div className="md:pt-4">
            <div className="sf-kicker mb-3">What you get</div>
            <h2 className="font-serif text-[26px] md:text-[34px] text-obsidian leading-tight mb-6">One plan. Everything included.</h2>
            <ul className="space-y-4 text-[15px] text-charcoal/75">
              <li><strong className="text-obsidian">4 to 6 pieces every 3 months.</strong> Apparel and accessories for the season ahead.</li>
              <li><strong className="text-obsidian">A real Mully stylist.</strong> Picks every piece for your style and sizes.</li>
              <li><strong className="text-obsidian">Fit confirmed first.</strong> Your stylist checks fit with you before anything ships.</li>
              <li><strong className="text-obsidian">Free size exchanges.</strong> Returns within 30 days of delivery.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* SPRING PRE-SEASON: after the builder so the join path stays first.
          Live from SPRING_PRESEASON.start (2027-01-12 00:00 ET); ?spring_preview=1 on previews. */}
      <SpringPreseason live={isSpringPreseasonLive()} previewAllowed={springPreviewAllowed()} joinHref={JOIN_HREF} placement="home" />

      {/* PROOF: what could be in yours (live, in stock) */}
      {showcase.length >= 4 ? (
        <section className="bg-white py-14 md:py-20 border-y border-obsidian/5">
          <div className="sf-wrap">
            <div className="flex items-end justify-between gap-6 mb-8">
              <div>
                <div className="sf-kicker mb-3">This season</div>
                <h2 className="font-serif text-[28px] md:text-[40px] text-obsidian leading-tight">What could be in your Reserve</h2>
              </div>
              <p className="hidden md:block text-[14px] text-charcoal/60 max-w-xs text-right">
                In stock now from {brandCount} brands. Your stylist picks from the full assortment.
              </p>
            </div>
            <div className="sf-rail">
              {showcase.map((p) => (
                <div key={p.slug} className="sf-card">
                  <div className="relative aspect-square bg-[#f4f3ef]">
                    <Image src={p.images[0]} alt={p.name} fill sizes="(min-width:768px) 280px, 60vw" className="object-contain p-4" />
                  </div>
                  <div className="p-4">
                    <div className="text-[10px] tracking-[0.22em] uppercase text-sage mb-1">{p.brand}</div>
                    <div className="text-[14px] text-obsidian leading-snug line-clamp-2 min-h-[2.6em]">{p.name.replace(new RegExp(`^${p.brand}\\s+`), "")}</div>
                    <div className="text-[12px] text-charcoal/55 mt-2">Retail {fmt(p.price)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* HOW IT WORKS: today / then every 3 months */}
      <section className="py-14 md:py-20">
        <div className="sf-wrap">
          <div className="text-center mb-10">
            <div className="sf-kicker mb-3">How it works</div>
            <h2 className="font-serif text-[28px] md:text-[40px] text-obsidian">Three steps. One stylist.</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-4 md:gap-6">
            {[
              { when: "Today", title: "Pick your style and sizes", body: "Three quick picks, then join. More about your style comes after checkout." },
              { when: "Before it ships", title: "Your stylist picks, you confirm fit", body: "A Mully stylist builds your Reserve. Nothing ships until your fit is confirmed." },
              { when: "Every 3 months", title: "A new Reserve arrives", body: "Fresh pieces each season. If a size misses, exchanges are free." },
            ].map((s, i) => (
              <div key={s.title} className="sf-card p-6 md:p-8">
                <div className="flex items-center gap-3 mb-5">
                  <span className="w-8 h-8 rounded-full bg-forest text-white text-[13px] flex items-center justify-center font-semibold">{i + 1}</span>
                  <span className="sf-kicker">{s.when}</span>
                </div>
                <h3 className="font-serif text-[22px] text-obsidian mb-2">{s.title}</h3>
                <p className="text-[15px] text-charcoal/70 leading-relaxed">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* LIFESTYLE + reviews (real Junip reviews hydrate here) */}
      <section className="py-14 md:py-20">
        <div className="sf-wrap grid md:grid-cols-2 gap-8 md:gap-14 items-center">
          <div className="relative aspect-[4/3] overflow-hidden">
            <Image src="/shop-redesign/lifestyle/loch-green-1600.jpg" alt="A golfer on the green at a Mully shoot." fill sizes="(min-width:768px) 560px, 100vw" className="object-cover" />
          </div>
          <div>
            <div className="sf-kicker mb-3">Why members stay</div>
            <h2 className="font-serif text-[28px] md:text-[40px] text-obsidian leading-tight mb-6">Less shopping. Better golf clothes.</h2>
            <ul className="space-y-4 text-[15px] text-charcoal/75">
              <li><strong className="text-obsidian">No more searching.</strong> Your stylist shops the brands so you don&rsquo;t have to.</li>
              <li><strong className="text-obsidian">Premium brands only.</strong> Rhone, Olydoe, Duck Head, Quiet Golf and more.</li>
              <li><strong className="text-obsidian">Ready for the season.</strong> Each Reserve is picked for the months ahead.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="bg-white py-14 md:py-20 border-y border-obsidian/5">
        <div className="sf-wrap">
          <div className="text-center mb-8">
            <div className="sf-kicker mb-3">Member reviews</div>
            <h2 className="font-serif text-[28px] md:text-[40px] text-obsidian">What members are saying</h2>
          </div>
          <span className="junip-product-review" data-product-id="8501257044160" />
        </div>
      </section>

      {/* FAQ */}
      <section className="py-14 md:py-20">
        <div className="sf-wrap max-w-3xl">
          <h2 className="font-serif text-[28px] md:text-[36px] text-obsidian text-center mb-8">Questions</h2>
          {[
            { q: "What comes in a Reserve?", a: "4 to 6 pieces of apparel and accessories, picked for your style and sizes, every 3 months." },
            { q: "Do I have to take a quiz?", a: "No. Pick a style and your sizes to join. After checkout you can tell your stylist more, and they confirm fit with you before anything ships." },
            { q: "What does shipping cost?", a: "Shipping for each Reserve is shown at checkout before you pay." },
            { q: "Can I give it as a gift?", a: "Yes. Gift a Season lets you give Reserve as a gift, and the recipient confirms their sizes." },
          ].map((f) => (
            <details key={f.q} className="border-b border-obsidian/10 py-5 group">
              <summary className="flex items-center justify-between cursor-pointer list-none text-[16px] text-obsidian font-medium">
                {f.q}
                <span className="text-sage text-xl group-open:rotate-45 transition-transform">+</span>
              </summary>
              <p className="mt-3 text-[15px] text-charcoal/70 leading-relaxed">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-forest text-white py-16 md:py-24 text-center">
        <div className="sf-wrap">
          <h2 className="font-serif text-[30px] md:text-[44px] mb-4">Ready for your first Reserve?</h2>
          <p className="text-white/75 text-[15px] mb-8">{price ? `${price} every 3 months. ` : ""}Three picks and you're in.</p>
          <a href={JOIN_HREF} className="sf-btn !bg-white !text-forest" data-home-cta="final">Get your first Reserve</a>
        </div>
      </section>

      {/* Minimal footer: no shop link */}
      <footer className="py-10 text-[12px] text-charcoal/55">
        <div className="sf-wrap flex flex-wrap gap-x-6 gap-y-3 justify-center">
          <a href={GIFT_HREF}>Gift a Season</a>
          <a href={MULLYBOX_HREF}>Mullybox 2.0</a>
          <a href="/login">Log in</a>
          <a href="/faq">FAQ</a>
          <a href="/policies/shipping">Shipping</a>
          <a href="/policies/refund">Returns</a>
          <a href="/contact">Contact</a>
        </div>
        {/* Crawl and merchant-policy links (SEO, 12/11). The shop stays off the homepage per Drew. */}
        <div className="sf-wrap flex flex-wrap gap-x-6 gap-y-3 justify-center mt-4 text-charcoal/45">
          <a href="/subscription">About Reserve</a>
          <a href="/blog">Journal</a>
          <a href="/blog/letters">The Mully Letter</a>
          <a href="/guides/dress-code">Golf dress codes</a>
          <a href="/about">About</a>
          <a href="/policies/terms">Terms</a>
          <a href="/policies/privacy">Privacy</a>
        </div>
      </footer>

      <HomeCtaTracker />
      <HomeStickyCta href={JOIN_HREF} label={price ? `Get your first Reserve · ${price}` : "Get your first Reserve"} />
    </div>
  );
}

/** Holiday gift announcement bar. Null once giftHolidayState leaves "holiday" (page revalidates every 300s). */
export function HomeGiftAnnouncement({ now = new Date() }: { now?: Date } = {}) {
  if (giftHolidayState(now) !== "holiday") return null;
  return (
    <div className="bg-forest text-white text-[12px] tracking-[0.08em] text-center py-2.5 px-4" data-testid="home-gift-announcement">
      Giving Reserve this year? <a href={GIFT_HREF} className="underline underline-offset-2">Gift a Season</a>
    </div>
  );
}
