/**
 * Code-level hero image overrides for Supabase Journal posts. Applied in
 * mapRowToPost, so the post hero, og:image, /blog and /blog/letters cards,
 * related cards and JSON-LD all use the same image. The blog_posts rows stay
 * untouched (revert = remove the entry).
 *
 * Real Mully photography only (CMO/CRO real-imagery rule). Shopify CDN URLs are
 * requested as a 3:2 crop, not the full-size original.
 */
export interface BlogImageOverride {
  image: string;
  imageAlt: string;
}

export const BLOG_IMAGE_OVERRIDES: Record<string, BlogImageOverride> = {
  // 2026-12-07: /shop/hero-fall-2026.jpg is AI-generated per Carl's photo
  // inventory. DSC08168-2.jpg is from the real 2025 Mully shoot (6000x3376).
  "last-minute-golf-gifts": {
    image: "https://cdn.shopify.com/s/files/1/0561/0530/4256/files/DSC08168-2.jpg?width=1920&height=1280&crop=center",
    imageAlt: "A divot tool and its case on a packaged golf shirt and cap, on grass at golden hour",
  },
  // 2026-12-09 (s25, CRO approved on #456): the AI render of boxes replaced by
  // the real season-grid.webp photo, padded to the 3:2 hero frame.
  "best-golf-subscription-boxes-2026-compared": {
    image: "/real/season-grid-3x2.webp",
    imageAlt: "Three golf polos and a quarter-zip from Quiet Golf, Olydoe and more",
  },
};
