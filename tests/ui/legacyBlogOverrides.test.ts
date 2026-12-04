import { describe, expect, it } from "vitest";
import { applyLegacyOverrides, cleanLegacyHtml, LEGACY_OVERRIDES, LEGACY_POSTS } from "@/lib/legacyBlog";

const OUTING = "golf-outing-ideas-35-formats-themes-contests-and-extras-with-a-planning-checklist";

// Verbatim from the Shopify "news" article body (2026-12-04, Admin API read).
const OUTING_RAW = `<p data-start="13583" data-end="13736">If you want a done-for-you gifting option built specifically for group golf events, check out <strong data-start="13677" data-end="13735"><a href="https://mymully.com/products/mully-outing-boxes">Mully Outing Concierge</a><a data-start="13679" data-end="13733" rel="noopener" class="decorated-link" href="https://outings.mymully.com/"><span aria-hidden="true" class="ms-0.5 inline-block align-middle leading-none"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" aria-hidden="true"><use fill="currentColor" href="/cdn/assets/sprites-core-k5zux585.svg#304883"></use></svg></span></a></strong>.</p>
<p data-start="13738" data-end="14144">Mully’s outing boxes are positioned as <strong data-start="13777" data-end="13855">“curated once, delivered to many,” built for golf trips and group weekends</strong>, with <strong data-start="13862" data-end="13881">group logistics</strong> and the option to work with a specialist for corporate/charity events. <span class="" data-state="closed"></span><br data-start="13992" data-end="13995">(They also market boxes as <strong data-start="14022" data-end="14041">starting at $50</strong> on their product page—useful if you’re building budget tiers.) <span class="" data-state="closed"></span></p>
<hr data-start="14146" data-end="14149">
<h2 data-start="14151" data-end="14200">8) Golf outing planning checklist (steal this)</h2>`;

describe("legacy post overrides", () => {
  it("only targets restored legacy posts", () => {
    for (const handle of Object.keys(LEGACY_OVERRIDES)) expect(LEGACY_POSTS[handle]).toBeDefined();
  });

  it("every outing replacement still matches the cleaned Shopify body", () => {
    const cleaned = cleanLegacyHtml(OUTING_RAW);
    for (const [from] of LEGACY_OVERRIDES[OUTING].replace ?? []) expect(cleaned).toContain(from);
  });

  it("outing post says outing gifts, with no box wording, price or em dash", () => {
    const out = applyLegacyOverrides(OUTING, cleanLegacyHtml(OUTING_RAW));
    const text = out.replace(/<[^>]+>/g, " ");
    expect(text).toContain("Mully outing gifts are positioned as");
    expect(text).toContain("Mully also offers outing gifts, which helps if you’re building budget tiers.");
    expect(text).not.toMatch(/\bbox(es)?\b/i);
    expect(text).not.toContain("$50");
    expect(text).not.toContain("\u2014");
  });

  it("outing hero is real photography served from /public", () => {
    const img = LEGACY_OVERRIDES[OUTING].image;
    expect(img?.url).toBe("/shop/hero-fall-2026.jpg");
    expect(img?.altText).not.toMatch(/[\u2014$]/);
  });

  it("posts without overrides are unchanged", () => {
    expect(applyLegacyOverrides("golf-ball-rollback", "<p>x</p>")).toBe("<p>x</p>");
  });
});
