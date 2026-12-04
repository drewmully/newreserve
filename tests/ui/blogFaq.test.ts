import { describe, expect, it } from "vitest";
import { faqPageJsonLd, faqsFor, plainText } from "@/lib/blogFaq";
import type { BlogSection } from "@/app/blog/posts";

const sections: BlogSection[] = [
  { heading: "Intro", paragraphs: ["No FAQ here."] },
  {
    heading: "Questions",
    paragraphs: [],
    faq: [
      { question: "Does it renew?", answer: "No. See [Gift a Season](/lp/gift-season) or [NGF](https://www.ngf.org/the-clubhouse/golf-industry-research/)." },
      { question: "  ", answer: "Blank questions are skipped." },
    ],
  },
];

describe("blog FAQ schema", () => {
  it("collects non-empty Q&As in section order", () => {
    expect(faqsFor(sections)).toHaveLength(1);
  });

  it("strips inline links to plain text", () => {
    expect(plainText("Try [Gift a Season](/lp/gift-season).")).toBe("Try Gift a Season.");
  });

  it("builds FAQPage JSON-LD", () => {
    const ld = faqPageJsonLd(faqsFor(sections));
    expect(ld?.["@type"]).toBe("FAQPage");
    expect(ld?.mainEntity[0]).toEqual({
      "@type": "Question",
      name: "Does it renew?",
      acceptedAnswer: { "@type": "Answer", text: "No. See Gift a Season or NGF." },
    });
  });

  it("returns null when a post has no FAQ", () => {
    expect(faqPageJsonLd(faqsFor([sections[0]]))).toBeNull();
  });
});
