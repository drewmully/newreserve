/**
 * s43 GEO/SEO: the subscription comparison post gives /subscription a
 * descriptive anchor and answers "is Mully Reserve worth it".
 */
import { describe, expect, it } from "vitest";
import { BLOG_ADDENDA, BLOG_POST_OVERRIDES } from "@/lib/blogAddenda";
import { blogArticleJsonLd, blogFaqJsonLd } from "@/lib/blogJsonLd";
import { serializeJsonLd } from "@/lib/safeJsonLd";
import type { BlogPost } from "@/app/blog/posts";

const SLUG = "best-golf-subscription-boxes-2026-compared";
const o = BLOG_POST_OVERRIDES[SLUG];
const Q = "Is Mully Reserve worth it?";
const A = "Mully Reserve is worth it if you want a stylist to handle your golf wardrobe. After a short style quiz, a Mully stylist picks 4 to 6 pieces each quarter from brands like Rhone, Olydoe, Duck Head and Quiet Golf. Your fit is confirmed before anything ships, and size exchanges are free. Current plan pricing is on the [Mully Reserve page](/subscription).";
const BANNED = /\$\d|\u2014|\u2013|--|\bbox(es)?\b|update (his|their|your) sizes|business day|ships? (in|within)|cancel/i;

describe("Mully Reserve section opener", () => {
  const sec = BLOG_ADDENDA[SLUG].find(a => a.kind === "replace" && a.heading === "Mully Reserve")!;
  const p1 = (sec as { paragraphs: string[] }).paragraphs[0];
  it("opens with a descriptive /subscription anchor and keeps the rest", () => {
    expect(p1.startsWith("Mully Reserve is a [quarterly golf clothing subscription](/subscription), and it works differently from the other four. You take a short style quiz")).toBe(true);
    expect(p1).toContain("Current plan pricing lives on the [Mully Reserve page](/subscription).");
  });
  it("drops the contrast line", () => {
    expect(JSON.stringify(BLOG_ADDENDA[SLUG])).not.toMatch(/not a blind box|structured differently/);
  });
});

describe("Is Mully Reserve worth it FAQ", () => {
  const items = o.faq!.items;
  it("sits right after the golf clothing subscription worth-it item, 7 items total", () => {
    expect(items).toHaveLength(7);
    const i = items.findIndex(f => f.q === "Is a golf clothing subscription worth it?");
    expect(items[i + 1]).toEqual({ q: Q, a: A });
  });
  it("uses checkable facts only, never a box", () => {
    expect(A).not.toMatch(BANNED);
  });
  it("FAQPage JSON-LD parses with 7 plain-text answers", () => {
    const ld = JSON.parse(serializeJsonLd(blogFaqJsonLd(items)));
    expect(ld.mainEntity).toHaveLength(7);
    const q = ld.mainEntity.find((e: { name: string }) => e.name === Q);
    expect(q.acceptedAnswer.text).toContain("Current plan pricing is on the Mully Reserve page.");
    expect(q.acceptedAnswer.text).not.toMatch(/\]\(/);
  });
  it("dateModified is 2026-12-30", () => {
    const post = { slug: SLUG, title: "t", excerpt: "e", image: "/x.jpg", publishedAt: "2026-04-19T17:52:53Z", updatedAt: "2026-04-19T17:52:53Z", ...o } as BlogPost;
    expect(JSON.parse(serializeJsonLd(blogArticleJsonLd(post))).dateModified).toBe("2026-12-30");
  });
});
