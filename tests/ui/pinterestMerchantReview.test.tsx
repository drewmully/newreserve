import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { readFileSync } from "fs";
import { ShopFooter } from "../../src/app/shop/components/ShopFooter";
import { productMetaTags, productOpenGraph, productOpenGraphMetadata } from "../../src/lib/productOpenGraph";
import type { ShopifyProduct } from "../../src/lib/shopify";

const variant = (id: string, availableForSale: boolean, price = 19.99) => ({
  id: `gid://shopify/ProductVariant/${id}`, title: id, price, reservePrice: price * 0.85,
  availableForSale, selectedOptions: [],
});
const product = (over: Partial<ShopifyProduct> = {}) => ({
  slug: "winston-golf-tour-towel", name: "Winston Golf Tour Towel", brand: "Winston", price: 19.99, reservePrice: 17,
  collection: "Golf Towel", description: "<p>A ribbed <b>terrycloth</b> tour towel.</p>", material: "", aboutBrand: "",
  whyWeLikeIt: "", sizing: "", images: ["/images/products/winston-tour-towel-white-green-folded.jpg", "https://cdn.shopify.com/x.jpg"],
  variants: [variant("1", false), variant("2", true)],
  ...over,
}) as unknown as ShopifyProduct;

describe("PDP Rich Pin meta", () => {
  it("builds product tags from the live product", () => {
    const og = productOpenGraph(product());
    expect(og).toMatchObject({
      title: "Winston Golf Tour Towel",
      description: "A ribbed terrycloth tour towel.",
      url: "https://www.mymully.com/shop/winston-golf-tour-towel",
      image: "https://www.mymully.com/images/products/winston-tour-towel-white-green-folded.jpg",
    });
    expect(Object.fromEntries(productMetaTags(og).map((t) => [t.property, t.content]))).toEqual({
      "og:type": "product",
      "product:price:amount": "19.99",
      "product:price:currency": "USD",
      "product:availability": "in stock",
      "product:brand": "Winston",
    });
    const meta = productOpenGraphMetadata(og);
    expect(meta.openGraph).toMatchObject({ title: og.title, url: og.url, images: [{ url: og.image }] });
    expect(meta.openGraph).not.toHaveProperty("type");
  });
  it("reports out of stock and skips missing price or image", () => {
    const og = productOpenGraph(product({ price: 0, images: [], variants: [variant("1", false)] as never }));
    const tags = Object.fromEntries(productMetaTags(og).map((t) => [t.property, t.content]));
    expect(tags["product:availability"]).toBe("out of stock");
    expect(tags).not.toHaveProperty("product:price:amount");
    expect(og.image).toBeUndefined();
  });
});

describe("Footer support and social links", () => {
  it("links shipping policy, return policy, start a return and both socials", () => {
    const { container } = render(<ShopFooter accent="#000" />);
    const links = [...container.querySelectorAll("a")].map((a) => [a.textContent?.trim() || a.getAttribute("aria-label"), a.getAttribute("href")]);
    for (const pair of [
      ["Contact us", "/contact"], ["Shipping policy", "/policies/shipping"], ["Return policy", "/policies/refund"],
      ["Start a return", "/returns"], ["About", "/about"], ["FAQ", "/faq"], ["Terms", "/policies/terms"], ["Privacy", "/policies/privacy"],
      ["Mully on Instagram", "https://www.instagram.com/MullyReserve"], ["Mully on Pinterest", "https://www.pinterest.com/mullyboxgolf/"],
    ]) expect(links).toContainEqual(pair);
    expect(container.textContent).not.toContain("Shipping and returns");
    for (const a of container.querySelectorAll("a[target=_blank]")) expect(a.getAttribute("rel")).toContain("noopener");
  });
});

describe("Contact and About copy", () => {
  it("shows the email and the privacy-policy mailing address on /contact", () => {
    const contact = readFileSync("src/app/contact/page.tsx", "utf8");
    expect(contact).toContain('href="mailto:info@mymully.com"');
    expect(contact).toContain("Mail: Mully Group, Inc., 555 Friendly St., Pontiac, MI 48341");
    expect(contact).not.toMatch(/Phone|tel:/i);
  });
  it("names only brands carried in /shop on /about", () => {
    const about = readFileSync("src/app/about/page.tsx", "utf8");
    expect(about).toContain("brands like Rhone, Olydoe, Duck Head and Quiet Golf");
    expect(about).not.toMatch(/Greyson|Field Day|Penfold/);
  });
});
