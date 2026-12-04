/**
 * FAQPage JSON-LD for Journal posts whose sections carry a `faq` array
 * (stored in blog_posts.sections). The visible Q&A list and the schema are
 * built from the same text, so they can't drift apart.
 */
import type { BlogFaq, BlogSection } from "@/app/blog/posts";

/** Every Q&A in the post, in section order. */
export function faqsFor(sections: BlogSection[]): BlogFaq[] {
  return sections.flatMap((s) => s.faq ?? []).filter((f) => f.question?.trim() && f.answer?.trim());
}

/** [label](url) becomes "label" for schema text. */
export function plainText(text: string): string {
  return text.replace(/\[([^\]]+)\]\((?:\/|https:\/\/)(?:[^()\s]|\([^()\s]*\))*\)/g, "$1");
}

export function faqPageJsonLd(faqs: BlogFaq[]) {
  if (faqs.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: plainText(f.question),
      acceptedAnswer: { "@type": "Answer", text: plainText(f.answer) },
    })),
  };
}
