/**
 * Article and FAQPage structured data for Journal posts (GEO refresh).
 * Letter issues keep letterArticleJsonLd (newsletterCollection.ts).
 */
import type { BlogPost } from "@/app/blog/posts";
import type { BlogFaqItem } from "@/lib/blogAddenda";
import { ORGANIZATION_ID } from "@/lib/brandJsonLd";
import { SITE_URL } from "@/lib/seo";

/** [label](url) becomes label, for schema text. */
export function plainText(text: string): string {
  return text.replace(/\[([^\]]+)\]\(((?:\/|https:\/\/)(?:[^()\s]|\([^()\s]*\))*)\)/g, "$1");
}

/** Latest of the code-level edit date and the row's updated_at. */
export function articleDateModified(post: BlogPost & { dateModified?: string }): string | undefined {
  const dates = [post.dateModified, post.updatedAt, post.publishedAt]
    .filter((d): d is string => Boolean(d))
    .map((d) => ({ d, t: new Date(d).getTime() }))
    .filter((x) => !Number.isNaN(x.t));
  if (!dates.length) return undefined;
  return dates.reduce((a, b) => (b.t > a.t ? b : a)).d;
}

export function blogArticleJsonLd(post: BlogPost & { dateModified?: string }) {
  const url = `${SITE_URL}/blog/${post.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.publishedAt,
    dateModified: articleDateModified(post),
    image: post.image ? [post.image.startsWith("/") ? `${SITE_URL}${post.image}` : post.image] : undefined,
    mainEntityOfPage: url,
    url,
    author: { "@type": "Organization", name: "Mully", url: SITE_URL },
    publisher: { "@id": ORGANIZATION_ID, "@type": "Organization", name: "Mully", url: SITE_URL },
  };
}

export function blogFaqJsonLd(items: BlogFaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: plainText(f.a) },
    })),
  };
}
