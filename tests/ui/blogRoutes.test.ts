import { beforeEach, describe, expect, it, vi } from "vitest";

// Blog posts moved from a static BLOG_POSTS array to Supabase (7e9e078b), so
// these tests drive the real data helpers through an in-memory Supabase stub.
type Row = Record<string, unknown>;
const db = vi.hoisted(() => {
  // The [slug] page imports client modules that initialize Firebase Auth under
  // jsdom; give it a dummy config (also set globally in tests/setup/ui.setup.ts).
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY ??= "test-firebase-api-key";
  return { rows: [] as Row[] };
});

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: () => {
      const filters: Array<(r: Row) => boolean> = [];
      let max = Infinity;
      const result = () => db.rows.filter((r) => filters.every((f) => f(r))).slice(0, max);
      const q = {
        select: () => q,
        eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), q),
        neq: (k: string, v: unknown) => (filters.push((r) => r[k] !== v), q),
        in: (k: string, vs: unknown[]) => (filters.push((r) => vs.includes(r[k])), q),
        order: () => q,
        limit: (n: number) => ((max = n), q),
        single: async () => {
          const [row] = result();
          return row ? { data: row, error: null } : { data: null, error: { message: "not found" } };
        },
        then: (resolve: (v: { data: Row[]; error: null }) => unknown) => resolve({ data: result(), error: null }),
      };
      return q;
    },
  }),
}));

vi.mock("@/app/components/AuthAwareSignIn", () => ({
  AuthAwareSignIn: () => null,
}));

import { getAllPublishedPosts, getPostBySlug } from "@/app/blog/posts";

const row = (slug: string, over: Row = {}): Row => ({
  slug,
  title: `Title ${slug}`,
  excerpt: `Excerpt ${slug}`,
  category: "Guides",
  date: "December 1, 2026",
  read_time: "4 min read",
  image: `https://cdn.example/${slug}.jpg`,
  image_alt: `Alt ${slug}`,
  intro: "Intro",
  highlights: [],
  sections: [],
  closing: "Closing",
  status: "published",
  publish_date: null,
  updated_at: null,
  ...over,
});

async function loadRouteModule() {
  return import("@/app/blog/[slug]/page");
}

describe("blog routes and data helpers", () => {
  beforeEach(() => {
    db.rows = [row("triage-test-post"), row("triage-draft-post", { status: "draft" })];
  });

  it("getAllPublishedPosts returns only published posts, mapped to BlogPost", async () => {
    const posts = await getAllPublishedPosts();
    expect(posts.map((p) => p.slug)).toEqual(["triage-test-post"]);
    expect(posts[0]).toMatchObject({ title: "Title triage-test-post", readTime: "4 min read", imageAlt: "Alt triage-test-post" });
  });

  it("generateMetadata returns article metadata for valid slug", async () => {
    const { generateMetadata } = await loadRouteModule();
    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: "triage-test-post" }),
    });

    expect(metadata.title).toBe("Title triage-test-post | Mully Journal");
    expect(metadata.description).toBe("Excerpt triage-test-post");
    expect(metadata.openGraph).toMatchObject({
      title: "Title triage-test-post",
      description: "Excerpt triage-test-post",
      type: "article",
    });
  });

  it("generateMetadata returns empty object for unknown or unpublished slug", async () => {
    const { generateMetadata } = await loadRouteModule();
    for (const slug of ["missing-slug", "triage-draft-post"]) {
      const metadata = await generateMetadata({
        params: Promise.resolve({ slug }),
      });
      expect(metadata).toEqual({});
    }
  });

  it("getPostBySlug resolves valid and invalid values", async () => {
    expect(await getPostBySlug("triage-test-post")).toMatchObject({ slug: "triage-test-post" });
    expect(await getPostBySlug("does-not-exist")).toBeNull();
  });
});
