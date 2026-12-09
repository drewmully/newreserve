"use client";
/* eslint-disable @next/next/no-img-element */
/* eslint-disable @next/next/no-html-link-for-pages */
import { EstShipDate, isRestockOnly } from "./EstShipDate";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { ShopifyProduct } from "@/lib/shopify";
import { shopProductPhoto, shopCardPhoto, shopProductLabel } from "@/lib/shopProductPhotos";
import { selectShopEdit, SHOP_EDIT_LIMIT } from "@/lib/shopMerchandising";
import { useMembership } from "@/app/context/MembershipContext";
import { money, variantLabel } from "@/lib/shopOutfit";
import { GIFT_TIERS } from "../shopCollections";
import { getShopPresentation, type SeasonalTheme, type ShopSeasonPresentation } from "../seasonalTheme";
import { ScrollToTop } from "./ScrollToTop";
import { ShopOutfitBuilder } from "./ShopOutfitBuilder";
import { ShopNewsletter } from "./ShopNewsletter";
import { ShopEditRail } from "./ShopEditRail";
import { ShopHeroHotspots } from "./ShopHeroHotspots";
import { CompactVariantPicker } from "./CompactVariantPicker";
import { HomeHeroExperiment } from "./HomeHeroExperiment";
import { HomeBfHero } from "./HomeBfHero";
import { HomeCmHero } from "./HomeCmHero";
import { HomeGiftHero } from "./HomeGiftHero";
import { HomeMbHero } from "./HomeMbHero";
import { HOLIDAY_GIFT_HERO_PICKS, MULLYBOX_HERO_ACTIVE } from "@/lib/homeHero";
import { isPastGiftOrderBy } from "@/lib/giftGuideDates";
import "./shop-redesign.css";
import "./shop-redesign-native.css";
import "./shop-outfit.css";
import "./shop-first.css";

function ProductCard({ product: p, onQuick }: { product: ShopifyProduct; onQuick: (p: ShopifyProduct) => void }) {
  const { hasShopDiscount, memberPrice } = useMembership();
  const available = p.variants.some(v => v.availableForSale);
  return <article className="card">
    <div className="card__media">
      <a href={`/shop/${p.slug}`} aria-label={p.name}><img src={shopCardPhoto(p)} alt={p.name} loading="lazy" /></a>
      <button className="shop-card-options" onClick={() => onQuick(p)} aria-label={`View options for ${p.name}`}>
        <span aria-hidden="true">{available ? "+" : "↗"}</span>
      </button>
    </div>
    <div className="card__body">
      <p className="card__brand">{p.brand}</p>
      <a className="card__name" href={`/shop/${p.slug}`} title={p.name}>{shopProductLabel(p)}</a>
      <div className="card__row"><span className="card__price">{hasShopDiscount && <del>{money(p.price)} </del>}{money(hasShopDiscount ? memberPrice(p.price) : p.price)}</span>{!available && <span className="shop-stock">Unavailable</span>}</div>
      {isRestockOnly(p.variants) && <p className="shop-stock">Restocking · Ships <EstShipDate weeks={p.preOrderEtaWeeks} /></p>}
    </div>
  </article>;
}

/** Homepage-only hero test inputs (home_hero_dual). */
export interface HomeHeroProps {
  /** Live Reserve quarterly price, already formatted, or null to hide it. */
  reservePrice: string | null;
  /** Largest live Gift a Season saving, formatted, for the holiday hero. */
  giftSavings?: string | null;
  /** Holiday hero on; decided on the server so HTML and hydration agree. */
  bfHero?: boolean;
}

export function ShopLanding({ products, editProducts = products, productsByCategory, theme, presentation = getShopPresentation(), journalPosts = [], homeHero, cmHero = false, giftHero = null }: {
  products: ShopifyProduct[];
  /** Seasonal hero, bar and copy. Computed on the server so hydration matches. */
  presentation?: ShopSeasonPresentation;
  editProducts?: ShopifyProduct[];
  productsByCategory: Record<string, ShopifyProduct[]>;
  theme: SeasonalTheme;
  journalPosts?: Array<{slug: string; title: string; excerpt: string; image: string; imageAlt: string}>;
  homeHero?: HomeHeroProps;
  /** Cyber Monday gift hero on "/" and "/shop"; decided on the server. */
  cmHero?: boolean;
  /** Holiday gift hero on "/" and "/shop"; null when off. Decided on the server. */
  giftHero?: { giftFrom: string | null; giftSavings: string | null } | null;
}) {
  const { addItemsToCart, hasShopDiscount, memberPrice, shopDiscountRate } = useMembership();
  const [quick, setQuick] = useState<ShopifyProduct | null>(null);
  const [variant, setVariant] = useState("");
  const [previewImage, setPreviewImage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [quickIsOpen, setQuickIsOpen] = useState(false);
  const [styledLook, setStyledLook] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const heroImage = useRef<HTMLImageElement>(null);
  const quickTrigger = useRef<HTMLElement | null>(null);
  const edit = useMemo(() => selectShopEdit(editProducts, SHOP_EDIT_LIMIT), [editProducts]);
  // Giftable gear for the holiday window; anything sold out drops out.
  // Until the Christmas order-by passes, restocking pieces stay out of this
  // gift rail so gift shoppers never read a ship date here (PDP and grids keep the ETA).
  const giftWindow = !isPastGiftOrderBy();
  // In the gift window, in-stock gift hero picks fill the row so it never shows half empty.
  const gearSlugs = ["technically-golf-tiger-stripe-needlepoint-belt", "sloat-organic-cotton-six-panel-hat", "jolly-golf-purist-organizer", "leon-weekender-duffel", "winston-golf-tour-towel"];
  const gear = [...new Set([...gearSlugs, ...(giftWindow ? HOLIDAY_GIFT_HERO_PICKS : [])])]
    .map(slug => products.find(p => p.slug === slug))
    .filter((p): p is ShopifyProduct => !!p && p.variants.some(v => v.availableForSale) && !(giftWindow && isRestockOnly(p.variants)))
    .slice(0, 4);
  const editTitle = `The ${presentation.editName.charAt(0).toUpperCase() + presentation.editName.slice(1)} Edit`;
  useEffect(() => {
    function update() {
      const outfit = document.getElementById("outfit")?.getBoundingClientRect();
      document.body.dataset.shopBuilderInView = String(!!outfit && outfit.top < 160 && outfit.bottom > window.innerHeight * .6);
    }
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      delete document.body.dataset.shopBuilderInView;
    };
  }, []);
  useEffect(() => {
    if (!quickIsOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [quickIsOpen]);
  function openQuick(p: ShopifyProduct, fromHero = false) {
    quickTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuick(p);
    setPreviewImage("");
    setStyledLook(fromHero);
    setVariant(p.variants.length === 1 ? p.variants[0].id : "");
    setError("");
    dialog.current?.showModal();
    setQuickIsOpen(true);
  }
  async function addQuick() {
    const v = quick?.variants.find(x => x.id === variant);
    if (!quick || !v?.availableForSale) return;
    setBusy(true); setError("");
    try {
      await addItemsToCart([{
        slug: quick.slug, name: quick.name, brand: quick.brand,
        price: v.price, retailPrice: v.price, variantId: v.id,
        variantTitle: variantLabel(v), image: v.image || shopProductPhoto(quick),
      }]); // Shopify applies the automatic one-item offer; avoid a duplicate code.
      dialog.current?.close();
    } catch {
      setError("Could not add this option. Check availability and try again.");
    } finally { setBusy(false); }
  }
  const activeVariant = quick?.variants.find(v => v.id === variant);
  const heroSection = (
        <section className="shop-hero" id="hero" aria-labelledby="shopHeroTitle">
          <picture>
            <source media="(max-width: 600px) and (orientation: portrait)" srcSet={presentation.hero.mobile} width={600} height={800} />
            <img ref={heroImage} className="shop-hero__image" src={presentation.hero.desktop} alt={presentation.hero.alt} width={1920} height={800} fetchPriority="high" loading="eager" />
          </picture>
          <div className="wrap shop-hero__in">
            <div className="shop-hero__copy">
              <h1 id="shopHeroTitle">{editTitle}</h1>
              <a className="shop-hero__cta" href="#edit" aria-label="Shop the edit" data-hero-cta="control_shop">[ shop ]</a>
            </div>
          </div>
          {presentation.hero.hotspot && <ShopHeroHotspots imageRef={heroImage} hotspot={presentation.hero.hotspot} />}
        </section>
  );
  return (
    <>
      <ScrollToTop />
      <div className="shop-redesign shop-first" style={{ "--accent": theme.accent, "--accent-d": theme.accentDark } as CSSProperties}>
        {(() => {
          const normalHero = homeHero?.bfHero ? <HomeBfHero giftSavings={homeHero.giftSavings ?? null} backgroundDesktop={presentation.hero.desktop} backgroundMobile={presentation.hero.mobile} /> : homeHero ? <HomeHeroExperiment season={presentation.editName} reservePrice={homeHero.reservePrice}>{heroSection}</HomeHeroExperiment> : heroSection;
          if (MULLYBOX_HERO_ACTIVE) return <HomeMbHero page={homeHero ? "home" : "shop"} giftFrom={giftHero?.giftFrom ?? null} giftSavings={giftHero?.giftSavings ?? homeHero?.giftSavings ?? null} showGiftTiers={!!giftHero} backgroundDesktop={presentation.hero.desktop} backgroundMobile={presentation.hero.mobile} />;
          if (cmHero) return <HomeCmHero page={homeHero ? "home" : "shop"} fallback={normalHero} backgroundDesktop={presentation.hero.desktop} backgroundMobile={presentation.hero.mobile} />;
          if (giftHero) {
            const bySlug = new Map(products.map(p => [p.slug, p]));
            const guidePhotos = HOLIDAY_GIFT_HERO_PICKS.map(h => bySlug.get(h)).filter((p): p is ShopifyProduct => !!p && p.images.length > 0 && !isRestockOnly(p.variants)).slice(0, 3).map(p => ({ src: shopCardPhoto(p), alt: p.name }));
            return <HomeGiftHero page={homeHero ? "home" : "shop"} fallback={normalHero} giftFrom={giftHero.giftFrom} giftSavings={giftHero.giftSavings} guidePhotos={guidePhotos} backgroundDesktop={presentation.hero.desktop} backgroundMobile={presentation.hero.mobile} />;
          }
          return normalHero;
        })()}
        <div className="shop-colorway-strip" aria-hidden="true" style={{ background: presentation.colorwayStrip }} />
        <section className="sec" id="edit">
          <div className="wrap">
            <ShopEditRail count={edit.length} season={presentation.editName}>
              {edit.map(p => <ProductCard key={p.slug} product={p} onQuick={openQuick} />)}
            </ShopEditRail>
            {!edit.length && <p>New pieces are on their way. Please check back soon.</p>}
          </div>
        </section>
        <ShopOutfitBuilder products={products} byCategory={productsByCategory} heading={presentation.outfitHeading} />
        {gear.length > 0 && <section className="sec shop-gear" id="seasonal-story">
          <div className="wrap">
            <div className="sechead">
              <h2 className="h2">{giftWindow ? "Gifts in stock now" : "Gear worth bringing"}</h2>
              {giftWindow ? <a className="ulink" href="/shop/gifts">The gift guide</a> : <a className="ulink" href="/shop/collection/shop-gear">Shop gear</a>}
            </div>
            <div className="grid shop-edit-grid">
              {gear.map(p => <ProductCard key={p.slug} product={p} onQuick={openQuick} />)}
            </div>
          </div>
        </section>}
        <section className="sec shop-gifts" id="gift-tiers">
          <div className="wrap">
            <div className="sechead"><h2 className="h2">Gifts for golfers</h2><a className="ulink" href="/shop/gifts">The gift guide</a></div>
            <div className="shop-gift-links">
              {GIFT_TIERS.map(t => <a key={t.key} href={`/shop/gifts/${t.key}`}><span>{t.title}</span><span aria-hidden="true">→</span></a>)}
            </div>
          </div>
        </section>
        <section className="sec" id="journal">
          <div className="wrap">
            <div className="sechead"><h2 className="h2">From the Journal</h2><a className="ulink" href="/blog">View all</a></div>
            <div className="journal">
              {journalPosts.length ? journalPosts.map(p => <a className="jcard" href={`/blog/${p.slug}`} key={p.slug}><img src={p.image} alt={p.imageAlt || ""} loading="lazy" /><h3>{p.title}</h3></a>) : [
                ["The Shelf", "A closer look at the products on our radar.", "/real/tile-gear.webp", "/lp/editorial"],
                ["Golf destinations", "Explore the places in our destination edit.", "/shop-redesign/lifestyle/pebble.jpg", "/lp/editorial?category=destinations#editorial-top"],
                ["The Mully 100", "Our collection of golf-adjacent Amazon finds.", "/shop-redesign/lifestyle/kiawah.jpg", "/lp/mully100"],
              ].map(([name, , image, href]) => <a className="jcard" href={href} key={name}><img src={image} alt="" loading="lazy" /><h3>{name}</h3></a>)}
            </div>
          </div>
        </section>
        <ShopNewsletter />
        <section className="sec shop-faq" id="faq">
          <div className="wrap faqwrap">
            <div><h2 className="h2">Good to know</h2></div>
            <div className="faq">
              <details><summary>Do I need a subscription to shop?<i /></summary><div><p>No. Shop individual products whenever you like. Mully Reserve is an optional quarterly service.</p></div></details>
              <details><summary>How do I choose my size?<i /></summary><div><p>Use the brand-specific size chart on each product page or the builder’s Size &amp; fit guide. Choose a size for each piece before adding it to your bag.</p></div></details>
              <details><summary>When will my order ship?<i /></summary><div><p>Restocking pieces ship in about 2 weeks. Check each product for current availability. Shipping options, costs, and taxes are confirmed at checkout.</p></div></details>
              <details><summary>What if the fit is wrong?<i /></summary><div><p>See our <a href="/policies/refund">return policy</a> for the 30-day return window and conditions, or <a href="/returns">start a return</a>.</p></div></details>
              <details><summary>How does the shop offer work?<i /></summary><div><p>Buy two or more eligible one-time pieces for 15% off one lowest-priced item. Review your bag for the applied discount and final total. This offer does not stack with Reserve.</p></div></details>
            </div>
          </div>
        </section>
        <dialog ref={dialog} id="shop-quick-dialog" className="outfit-fit shop-quick" aria-labelledby="quick-title"
          onClose={() => { setQuickIsOpen(false); setQuick(null); quickTrigger.current?.focus({ preventScroll: true }); }}
          onClick={e => {
            if (e.target !== e.currentTarget) return;
            const r = e.currentTarget.getBoundingClientRect();
            if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.currentTarget.close();
          }}
        >
          <div className="outfit-fit__head"><h2 id="quick-title">{quick?.name}</h2><button onClick={() => dialog.current?.close()} aria-label="Close product options">×</button></div>
          {quick && <>
            <div className="shop-quick__product">
              <img src={activeVariant?.image || previewImage || shopProductPhoto(quick)} alt={quick.name} width={140} height={160} />
              <div>
                <p className="shop-quick__brand">{quick.brand}</p>
                <p className="shop-quick__price">{money(hasShopDiscount ? memberPrice(activeVariant?.price ?? quick.price) : (activeVariant?.price ?? quick.price))}{hasShopDiscount && <small> · Member price, {Math.round(shopDiscountRate * 100)}% off</small>}</p>
                {!quick.variants.some(v => v.availableForSale) && <p className="shop-quick__stock" role="status">Currently unavailable</p>}
                {activeVariant?.currentlyNotInStock && <p className="shop-quick__stock">Restocking · Est. ships <EstShipDate weeks={quick.preOrderEtaWeeks} /></p>}
                {styledLook && <p className="shop-quick__note">Styled illustration. Product photos show the actual item; fit may differ.</p>}
              </div>
            </div>
            {quick.variants[0]?.selectedOptions.length > 1 ? <CompactVariantPicker key={quick.slug} product={quick} value={variant} onChange={setVariant} onPreview={setPreviewImage} /> : <label className="quick-select">Choose your option<select value={variant} onChange={e => setVariant(e.target.value)}>
              <option value="">Select a size / option</option>
              {quick.variants.map(v => <option key={v.id} value={v.id} disabled={!v.availableForSale}>{variantLabel(v)}{!v.availableForSale ? " · Unavailable" : ""}</option>)}
            </select></label>}
            <div className="shop-quick__actions">
            {error && <p role="alert">{error}</p>}
            <button className="btn btn--accent btn--block" disabled={!activeVariant?.availableForSale || busy} onClick={addQuick}>{busy ? "Adding…" : !quick.variants.some(v => v.availableForSale) ? "Currently unavailable" : "Add to bag"}</button>
            <a href={`/shop/${quick.slug}`}>Full details, sizing &amp; availability ↗</a>
            </div>
          </>}
        </dialog>
      </div>
    </>
  );
}
