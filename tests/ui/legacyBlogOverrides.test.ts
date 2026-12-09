import { describe, expect, it } from "vitest";
import {
  applyLegacyOverrides,
  applyLegacyTextOverrides,
  brandSwap,
  cleanLegacyHtml,
  LEGACY_OVERRIDES,
  LEGACY_POSTS,
} from "@/lib/legacyBlog";
import article from "../fixtures/legacyOutingArticle.json";

const OUTING = "golf-outing-ideas-35-formats-themes-contests-and-extras-with-a-planning-checklist";
const EM_DASH = "\u2014";

// Full verbatim Shopify article (body + excerpt), same pipeline as getLegacyPost().
const cleaned = cleanLegacyHtml(article.body);
const html = applyLegacyOverrides(OUTING, cleaned);
const bodyText = html.replace(/<[^>]+>/g, " ");
const excerpt = applyLegacyTextOverrides(OUTING, brandSwap(article.excerpt));

describe("legacy post overrides", () => {
  it("only targets restored legacy posts", () => {
    for (const handle of Object.keys(LEGACY_OVERRIDES)) expect(LEGACY_POSTS[handle]).toBeDefined();
  });

  it("every outing body replacement still matches the cleaned Shopify body", () => {
    for (const [from] of LEGACY_OVERRIDES[OUTING].replace ?? []) expect(cleaned).toContain(from);
  });

  it("every outing text replacement still matches the Shopify excerpt", () => {
    for (const [from] of LEGACY_OVERRIDES[OUTING].replaceText ?? []) expect(article.excerpt).toContain(from);
  });

  it("outing post says outing gifts, with no box wording or price", () => {
    expect(bodyText).toContain("Mully outing gifts are positioned as");
    expect(bodyText).toContain("That makes it easy to set budget tiers.");
    expect(bodyText).not.toMatch(/\bbox(es)?\b/i);
    expect(bodyText).not.toContain("$50");
  });

  it("no em dash anywhere in the rendered outing post or its description", () => {
    expect(html).not.toContain(EM_DASH);
    expect(excerpt).not.toContain(EM_DASH);
    expect(brandSwap(article.title)).not.toContain(EM_DASH);
    expect(LEGACY_OVERRIDES[OUTING].image?.altText).not.toContain(EM_DASH);
  });

  it("outing hero is the real Mully shoot photo as a 3:2 crop", () => {
    const img = LEGACY_OVERRIDES[OUTING].image;
    expect(img?.url).toMatch(/^https:\/\/cdn\.shopify\.com\/.*\/Mully_Loch-19\.jpg\?width=1920&height=1280&crop=center$/);
    expect(img?.url).not.toContain("hero-fall-2026");
    expect(img?.altText).not.toContain("$");
  });

  it("posts without overrides are unchanged", () => {
    expect(applyLegacyOverrides("golf-ball-rollback", "<p>x\u2014y</p>")).toBe("<p>x\u2014y</p>");
    expect(applyLegacyTextOverrides("golf-ball-rollback", "x\u2014y")).toBe("x\u2014y");
  });
});
