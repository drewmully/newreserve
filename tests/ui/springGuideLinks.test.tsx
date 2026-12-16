/**
 * s34: contextual links to /blog/what-to-wear-golfing-in-spring from the
 * weather hub, three weather guides and the Pebble Beach dress-code guide.
 */
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/shopify", () => ({ getCollectionProducts: vi.fn(async () => []) }));
vi.mock("@/app/shop/components/ShopPageShell", () => ({ ShopPageShell: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/app/guides/components/WearGuideTracker", () => ({ WearGuideTracker: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/app/shop/components/ShopProductCard", () => ({ ShopProductCard: () => null }));

import { WearGuidePage } from "@/app/guides/components/WearGuidePage";
import { WearGuideHub } from "@/app/guides/components/WearGuideHub";
import { WEAR_GUIDES } from "@/lib/wearGuides";

const HREF = "/blog/what-to-wear-golfing-in-spring";
const linkRe = (anchor: string) => new RegExp(`<a[^>]*href="${HREF}"[^>]*>${anchor}</a>`);

function ldBlocks(html: string): unknown[] {
  return [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
}

const CASES: Array<[string, string]> = [
  ["golf-in-55-degrees", "spring golf outfits by temperature"],
  ["golf-in-the-rain", "spring golf layering guide"],
  ["golf-in-the-wind", "what to wear golfing in spring"],
  ["pebble-beach", "spring golf layering guide"],
];

describe("spring guide internal links", () => {
  it("weather hub links to the spring guide in context", () => {
    const html = renderToStaticMarkup(<WearGuideHub kind="weather" />);
    expect(html).toMatch(linkRe("what to wear golfing in spring"));
    expect(html).toContain("Spring weeks can swing from the 40s to the 70s.");
    expect(ldBlocks(html).length).toBeGreaterThan(0);
  });

  it("dress-code hub is unchanged", () => {
    expect(renderToStaticMarkup(<WearGuideHub kind="dress-code" />)).not.toContain(HREF);
  });

  for (const [slug, anchor] of CASES) {
    it(`${slug} links to the spring guide with descriptive anchor text`, async () => {
      const guide = WEAR_GUIDES.find((g) => g.slug === slug)!;
      const html = renderToStaticMarkup(await WearGuidePage({ guide }));
      expect(html).toMatch(linkRe(anchor));
      // One contextual body link per page (the 50 degree guide keeps its FAQ link).
      expect(html.match(new RegExp(`href="${HREF}"`, "g"))!.length).toBe(1);
      for (const ld of ldBlocks(html)) expect(ld).toBeTruthy();
    });
  }
});
