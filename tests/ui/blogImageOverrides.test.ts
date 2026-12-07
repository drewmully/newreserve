import { describe, expect, it } from "vitest";
import { BLOG_IMAGE_OVERRIDES } from "@/lib/blogImageOverrides";
import { LEGACY_OVERRIDES } from "@/lib/legacyBlog";

// public/shop/hero-fall-2026.jpg is AI-generated (Carl's photo inventory, 2026-12-07).
const AI_IMAGE = /hero-fall-2026/;

describe("blog hero image overrides", () => {
  it("last-minute gifts post uses the real DSC08168-2 shoot photo as a 3:2 crop", () => {
    const o = BLOG_IMAGE_OVERRIDES["last-minute-golf-gifts"];
    expect(o.image).toBe("https://cdn.shopify.com/s/files/1/0561/0530/4256/files/DSC08168-2.jpg?width=1920&height=1280&crop=center");
  });

  it("no blog or legacy hero override uses the AI fairway image", () => {
    for (const o of Object.values(BLOG_IMAGE_OVERRIDES)) expect(o.image).not.toMatch(AI_IMAGE);
    for (const o of Object.values(LEGACY_OVERRIDES)) expect(o.image?.url ?? "").not.toMatch(AI_IMAGE);
  });

  it("alt text is plain: no em dash, no price, no stock claim", () => {
    for (const o of Object.values(BLOG_IMAGE_OVERRIDES)) {
      expect(o.imageAlt).not.toMatch(/[\u2014$]|in stock/i);
      expect(o.imageAlt.length).toBeGreaterThan(10);
    }
  });
});
