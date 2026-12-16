import { readFileSync } from "node:fs";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ShopifyProduct } from "@/lib/shopify";
import { getSeasonalTheme, getShopPresentation } from "@/app/shop/seasonalTheme";
vi.mock("@/app/context/MembershipContext", () => ({ useMembership: () => ({ addItemsToCart: vi.fn() }) }));
vi.mock("@/app/shop/components/ScrollToTop", () => ({ ScrollToTop: () => null }));
vi.mock("@/app/shop/components/ShopOutfitBuilder", () => ({ ShopOutfitBuilder: () => <section id="outfit" /> }));
vi.mock("@/app/shop/components/ShopNewsletter", () => ({ ShopNewsletter: () => null }));
import { ShopLanding } from "@/app/shop/components/ShopLanding";
import prepared from "@/lib/shopProductPhotos.json";

const photo=prepared.find(p=>p.slug==="olydoe-og-supima-hollow-polo")!;
const product={
  slug:photo.slug, name:"Olydoe OG Supima Hollow Polo",brand:"Olydoe",
  images:[photo.catalogPrimary], price:110, description:"This long merchandising copy belongs on the product page.",
  variants:[{id:"gid://shopify/ProductVariant/1",title:"M",price:110,availableForSale:true,selectedOptions:[{name:"Size",value:"M"}]}],
} as ShopifyProduct;

describe("quiet shop visual contract",()=>{
  // While MULLYBOX_HERO_ACTIVE (src/lib/homeHero.ts, #492) the shop hero is the
  // Mullybox 2.0 hero, laid over the real course photo for every season
  // (AI-styled frost/fall heroes retired in #437 and #461).
  it("serves the Mullybox 2.0 hero on the real course photo during the holiday edit",()=>{
    const when=new Date("2026-12-01T17:00:00Z");
    const {container}=render(<ShopLanding products={[product]} productsByCategory={{}} theme={getSeasonalTheme(when)} presentation={getShopPresentation(when,"")} />);
    const hero=container.querySelector("#hero")!;
    expect(hero).toHaveAttribute("data-home-hero","mullybox_2026");
    expect(hero.querySelector("h1")).toHaveTextContent("The mystery is back.");
    expect(hero.querySelector("img")).toHaveAttribute("src","/shop-redesign/lifestyle/loch-green-desktop.webp");
    expect(hero.querySelector("source")).toHaveAttribute("srcset","/shop-redesign/lifestyle/loch-green-mobile.webp");
    expect(container.innerHTML).not.toContain("winter-frost");
  });
  it("keeps the hero to one headline with an eager, high-priority background",()=>{
    const {container}=render(<ShopLanding products={[product]} productsByCategory={{}} theme={getSeasonalTheme(new Date(2026,8,30))} presentation={getShopPresentation(new Date(2026,8,30),"")} />);
    const hero=container.querySelector("#hero")!;
    expect(hero.querySelectorAll("h1")).toHaveLength(1);
    expect(hero.querySelector("img")).toHaveAttribute("src","/shop-redesign/lifestyle/loch-green-desktop.webp");
    expect(hero.querySelector("img")).toHaveAttribute("fetchpriority","high");
    expect(hero.querySelector("img")).toHaveAttribute("loading","eager");
    expect(hero.querySelector("source")).toHaveAttribute("srcset","/shop-redesign/lifestyle/loch-green-mobile.webp");
    expect(hero.querySelector("source")).toHaveAttribute("media","(max-width: 600px) and (orientation: portrait)");
    expect(container.innerHTML).not.toContain("fall-fairway-vest");
    expect(container.querySelector(".shop-selection-note")).toBeNull();
  });
  it("ships real responsive images and publicly accessible shop routes",()=>{
    for (const view of ["desktop","mobile"]) {
      const asset=readFileSync(`public/shop-redesign/lifestyle/fall-fairway-vest-${view}.webp`);
      expect(asset.subarray(8,12).toString()).toBe("WEBP");
      expect(asset.byteLength).toBeLessThan(500_000);
    }
    for (const path of ["components/ShopLanding.tsx","[slug]/page.tsx","collection/[handle]/page.tsx","gifts/[tier]/page.tsx"]) {
      expect(readFileSync(`src/app/shop/${path}`,"utf8")).not.toContain("ShopPasswordGate");
    }
    const css=readFileSync("src/app/shop/components/shop-first.css","utf8");
    expect(css).toContain("calc(100svh - 128px)");
    expect(css).toContain("@media(min-aspect-ratio:2/1)");
  });
  it("uses a normalized packshot and retains accessible options",()=>{
    const show=vi.fn(function(this: HTMLDialogElement) { this.open=true; });
    HTMLDialogElement.prototype.showModal=show;
    const {container}=render(<ShopLanding products={[product]} productsByCategory={{}} theme={getSeasonalTheme()} />);
    expect(container.querySelector("#edit img")).toHaveAttribute("src",photo.prepared);
    expect(container.querySelectorAll("#edit .card__price")).toHaveLength(1);
    expect(container.querySelectorAll("#edit .card__quick")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button",{name:`View options for ${product.name}`}));
    expect(show).toHaveBeenCalledOnce();
    expect(screen.getByRole("combobox")).toHaveTextContent("M");
  });
  it("keeps footer grid syntax valid and separates the builder's layout rules",()=>{
    const footer=readFileSync("src/app/shop/components/ShopFooter.tsx","utf8");
    expect(footer).toContain("md:grid-cols-[2fr_1fr_1fr]");
    expect(footer).not.toContain("md:grid-cols-[2fr,1fr,1fr]");
    const css=readFileSync("src/app/shop/components/shop-first.css","utf8");
    expect(css).toContain(".sec:not(.outfit)");
    expect(css).toContain("grid-template-columns:repeat(4,minmax(0,1fr))");
    expect(css).toContain("grid-template-columns:repeat(2,minmax(0,1fr))");
  });
  it("keeps every catalog piece in the edit and replaces the secondary nav with decorative colors",()=>{
    const products=Array.from({length:7},(_,i)=>({...product,slug:`piece-${i}`,name:`Piece ${i}`}));
    const {container}=render(<ShopLanding products={products} productsByCategory={{}} theme={getSeasonalTheme()} />);
    expect(container.querySelectorAll("#mully-edit-rail .card")).toHaveLength(7);
    expect(container.querySelector(".shop-categories")).toBeNull();
    expect(container.querySelector(".shop-colorway-strip")).toHaveAttribute("aria-hidden","true");
    expect(container.querySelector(".shop-colorway-strip")).toBeEmptyDOMElement();
    const css=readFileSync("src/app/shop/components/shop-first.css","utf8");
    expect(css).toMatch(/\.shop-colorway-strip\{height:8px/);
    expect(css).toContain("background:linear-gradient(90deg,#ede6d6");
    // The control hero's "Shop the edit" CTA is replaced by the Mullybox hero cards.
    expect(container.querySelector('#hero a[data-hero-cta="mb_mullybox"]')).not.toBeNull();
  });
});
