import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const ph = vi.hoisted(() => ({ __loaded: true, capture: vi.fn() }));
vi.mock("posthog-js", () => ({ default: ph }));

import { BLOG_COMMERCE, RESERVE_ANSWER_CTA, RESERVE_MID_COPY, RESERVE_STICKY_COPY } from "@/lib/blogCommerce";
import { BLOG_POST_OVERRIDES } from "@/lib/blogAddenda";
import { BlogCommerceProvider } from "@/app/blog/commerce/BlogCommerceClient";
import { BlogStickyCta } from "@/app/blog/commerce/BlogStickyCta";

const SLUG = "best-golf-subscription-boxes-2026-compared";

function mockMobile(matches: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as never;
}

function setup(bottom: number) {
  document.body.innerHTML = "";
  const anchor = document.createElement("section");
  anchor.id = "short-answer";
  anchor.getBoundingClientRect = () => ({ bottom, top: bottom - 200 }) as DOMRect;
  document.body.appendChild(anchor);
  window.requestAnimationFrame = (cb: FrameRequestCallback) => { cb(0); return 1; };
  return render(
    <BlogCommerceProvider slug={SLUG} template="blog">
      <BlogStickyCta anchorId="short-answer" />
    </BlogCommerceProvider>,
    { container: document.body.appendChild(document.createElement("div")) },
  );
}

beforeEach(() => {
  ph.capture.mockReset();
  sessionStorage.clear();
});

describe("s20 comparison post CTAs", () => {
  it("turns on the answer box and keeps the post locked", () => {
    expect(BLOG_COMMERCE[SLUG]).toMatchObject({ reserveAnswer: true, reserveMid: true, locked: true });
    const answer = BLOG_POST_OVERRIDES[SLUG]?.answer;
    expect(answer?.heading).toBeTruthy();
    const sentences = answer!.paragraphs.join(" ").split(/(?<=\.)\s+/);
    expect(sentences.length).toBeGreaterThanOrEqual(2);
    expect(sentences.length).toBeLessThanOrEqual(4);
  });

  it("every s20 CTA goes to /subscription", () => {
    for (const c of [RESERVE_ANSWER_CTA, RESERVE_MID_COPY, RESERVE_STICKY_COPY]) expect(c.href).toBe("/subscription");
  });

  it("copy has no dashes, prices, stock, cancel terms, and never calls Reserve a box", () => {
    const answer = BLOG_POST_OVERRIDES[SLUG]!.answer!.paragraphs.join(" ");
    const all = JSON.stringify([answer, RESERVE_ANSWER_CTA, RESERVE_STICKY_COPY]);
    expect(all).not.toMatch(/\u2014|\u2013|--/);
    expect(all).not.toMatch(/\$\d|in stock|sold out|cancel/i);
    expect(all).not.toMatch(/Reserve[^.]*\bbox\b/i);
    expect(JSON.stringify([RESERVE_ANSWER_CTA, RESERVE_STICKY_COPY]).toLowerCase()).not.toMatch(/\bbox(es)?\b/);
  });

  it("stays hidden until the reader scrolls past the answer box", () => {
    mockMobile(true);
    setup(300);
    const bar = screen.getByRole("complementary", { hidden: true });
    expect(bar.dataset.visible).toBe("false");
    expect(ph.capture).not.toHaveBeenCalled();
  });

  it("shows on mobile after the answer box and tracks sticky_mobile views and clicks", () => {
    mockMobile(true);
    setup(-10);
    const bar = screen.getByRole("complementary");
    expect(bar.dataset.visible).toBe("true");
    expect(ph.capture).toHaveBeenCalledWith("blog_cta_viewed",
      expect.objectContaining({ slug: SLUG, block: "reserve_sticky", placement: "sticky_mobile", target_path: "/subscription", variant: "live" }),
      expect.anything());
    const link = screen.getByText(RESERVE_STICKY_COPY.cta);
    expect(link.getAttribute("href")).toBe("/subscription");
    link.addEventListener("click", e => e.preventDefault());
    act(() => link.click());
    expect(ph.capture).toHaveBeenCalledWith("blog_cta_clicked",
      expect.objectContaining({ block: "reserve_sticky", placement: "sticky_mobile" }), expect.anything());
  });

  it("never shows on desktop", () => {
    mockMobile(false);
    setup(-10);
    expect(screen.getByRole("complementary", { hidden: true }).dataset.visible).toBe("false");
  });

  it("dismiss hides it for the session", () => {
    mockMobile(true);
    setup(-10);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("complementary", { hidden: true })).toBeNull();
    expect(sessionStorage.getItem("mully_blog_sticky_dismissed")).toBe("1");
  });
});

