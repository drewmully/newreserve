import { createClient } from "@supabase/supabase-js";
import { LETTER_ISSUE_SLUGS } from "@/lib/letterIssues";
import { BLOG_IMAGE_OVERRIDES } from "@/lib/blogImageOverrides";

export type BlogCategory =
  | "Gear"
  | "Travel"
  | "The Craft"
  | "Inside the Reserve"
  | "Guides"
  | "Partners"
  | "The Mully Letter";

export interface BlogSection {
  heading: string;
  paragraphs: string[];
  /** Optional section image (absolute URL). Used by newsletter issues. */
  image?: string;
  imageAlt?: string;
  /** Photo credit or caption shown under the section image. */
  caption?: string;
  /** Pull quote shown after the paragraphs. */
  quote?: string;
  /** Coded panel shown after the paragraphs (own styling, copy lives in code). */
  panel?: "mullybox-2";
  /** Q&As shown after the paragraphs and emitted as FAQPage JSON-LD. */
  faq?: BlogFaq[];
}

export interface BlogFaq {
  question: string;
  /** Supports the same [label](/path) inline link syntax as paragraphs. */
  answer: string;
}

export interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  category: BlogCategory;
  date: string;
  readTime: string;
  image: string;
  imageAlt: string;
  featured?: boolean;
  intro: string;
  highlights: string[];
  sections: BlogSection[];
  closing: string;
  /** ISO publish timestamp (publish_date column). */
  publishedAt?: string;
  /** ISO last-update timestamp (updated_at column). */
  updatedAt?: string;
}

export const CATEGORY_COLORS: Record<BlogCategory, string> = {
  Gear: "bg-ember/10 text-ember",
  Travel: "bg-forest/10 text-forest",
  "The Craft": "bg-sage/15 text-sage",
  "Inside the Reserve": "bg-forest/10 text-forest",
  Guides: "bg-ember/10 text-ember",
  Partners: "bg-taupe/20 text-charcoal/65",
  "The Mully Letter": "bg-forest/10 text-forest",
};

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://xnfjdbpjuaezxjgargto.supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhuZmpkYnBqdWFlenhqZ2FyZ3RvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ0NzMxOTAsImV4cCI6MjA5MDA0OTE5MH0.rY1jpedgZ0qJmIRNJLYJNCuIBwBTljWJGpcZI9-YN_g",
);

const LETTER_DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });

/** Letter issues show the send date one way everywhere: "November 8, 2026". */
function letterDate(row: Record<string, unknown>): string {
  const d = new Date(row.publish_date as string);
  return Number.isNaN(d.getTime()) ? (row.date as string) : LETTER_DATE.format(d);
}

function mapRowToPost(row: Record<string, unknown>): BlogPost {
  const imageOverride = BLOG_IMAGE_OVERRIDES[row.slug as string];
  return {
    slug: row.slug as string,
    title: row.title as string,
    excerpt: row.excerpt as string,
    // Letter issues are stored under an allowed category; show the collection.
    category: (LETTER_ISSUE_SLUGS.includes(row.slug as string) ? "The Mully Letter" : row.category) as BlogCategory,
    date: LETTER_ISSUE_SLUGS.includes(row.slug as string) ? letterDate(row) : (row.date as string),
    readTime: row.read_time as string,
    image: imageOverride?.image ?? (row.image as string),
    imageAlt: imageOverride?.imageAlt ?? (row.image_alt as string),
    featured: row.featured as boolean | undefined,
    intro: row.intro as string,
    highlights: row.highlights as string[],
    sections: row.sections as BlogSection[],
    closing: row.closing as string,
    publishedAt: (row.publish_date as string | null) ?? undefined,
    updatedAt: (row.updated_at as string | null) ?? undefined,
  };
}

export async function getAllPublishedPosts(): Promise<BlogPost[]> {
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*")
    .eq("status", "published")
    .order("publish_date", { ascending: false });
  if (error || !data) return [];
  return data.map(mapRowToPost);
}

/** Published issues of The Mully Letter, newest first. */
export async function getLetterPosts(): Promise<BlogPost[]> {
  if (LETTER_ISSUE_SLUGS.length === 0) return [];
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*")
    .eq("status", "published")
    .in("slug", [...LETTER_ISSUE_SLUGS])
    .order("publish_date", { ascending: false });
  if (error || !data) return [];
  return data.map(mapRowToPost);
}

export async function getFeaturedPost(): Promise<BlogPost | null> {
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*")
    .eq("status", "published")
    .eq("featured", true)
    .order("publish_date", { ascending: false })
    .limit(1)
    .single();
  if (error || !data) return null;
  return mapRowToPost(data);
}

export async function getPostBySlug(slug: string): Promise<BlogPost | null> {
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .single();
  if (error || !data) return null;
  return mapRowToPost(data);
}

export async function getRelatedPosts(
  currentSlug: string,
  limit = 3,
): Promise<BlogPost[]> {
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*")
    .eq("status", "published")
    .neq("slug", currentSlug)
    .order("publish_date", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return data.map(mapRowToPost);
}

/** Slugs and last-updated dates of published posts, for /sitemap.xml. */
export async function getPublishedPostDates(): Promise<{ slug: string; updated: string | null }[]> {
  const { data, error } = await supabase
    .from("blog_posts")
    .select("slug, updated_at, publish_date")
    .eq("status", "published");
  if (error || !data) return [];
  return data.map((r) => ({
    slug: r.slug as string,
    updated: ((r.updated_at as string | null) ?? (r.publish_date as string | null) ?? null),
  }));
}
