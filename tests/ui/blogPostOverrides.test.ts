import { describe, expect, it } from "vitest";

import { BLOG_ADDENDA, BLOG_POST_OVERRIDES } from "@/lib/blogAddenda";

function overrideText(slug: string): string {
  const o = BLOG_POST_OVERRIDES[slug] ?? {};
  return [o.intro ?? "", ...(o.highlights ?? []), o.closing ?? ""].join(" ");
}

function addendaText(slug: string): string {
  return JSON.stringify(BLOG_ADDENDA[slug] ?? []);
}

describe("blog post overrides", () => {
  it("Rhone Commuter pants post drops the savings claim and the plain onboarding URL", () => {
    const slug = "best-golf-pants-2026-rhone-commuter";
    const closing = BLOG_POST_OVERRIDES[slug]?.closing ?? "";
    expect(closing).toContain("start with Rhone and get the fit right");
    expect(closing).toContain("[Mully Reserve](/subscription)");
    const text = `${overrideText(slug)} ${addendaText(slug)}`;
    expect(text).not.toMatch(/\$\d/);
    expect(text).not.toMatch(/saving/i);
    expect(text).not.toMatch(/onboarding/i);
    expect(text).not.toMatch(/Reserve pricing/i);
    expect(text).not.toMatch(/\bbox\b/i);
    expect(text).not.toMatch(/[\u2013\u2014]/);
  });
});
