/**
 * s36: the Gift a Season blog panel adds the opt-in gift note line after the
 * gift guide's order-by date (Dec 14 end of day ET), evaluated at render time.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const ph = vi.hoisted(() => ({ capture: vi.fn(), get_distinct_id: vi.fn(() => "d") }));
vi.mock("posthog-js", () => ({ default: ph }));
vi.mock("@/lib/firebase", () => ({ app: {}, auth: null, db: null }));

import { END_COPY, endCopyFor, giftSeasonPanelBody } from "@/lib/blogCommerce";
import { GIFT_POST_CUTOFF_NOTIFY_LINE } from "@/lib/giftGuideDates";
import { EndPanel, LetterEndCard } from "@/app/blog/commerce/BlogCommerce";
import { BlogCommerceProvider } from "@/app/blog/commerce/BlogCommerceClient";

const BEFORE = new Date("2026-12-14T17:00:00Z");
const AFTER = new Date("2026-12-15T06:00:00Z");
const BASE = "Picked by a Mully stylist in the sizes you choose. You pay once, it never renews, and he can update his sizes before each season.";
const NOTE = "Giving it last minute? Email them a gift note on the day you pick.";

afterEach(() => { vi.useRealTimers(); });

describe("Gift a Season blog panel body", () => {
  it("uses the shared line", () => {
    expect(GIFT_POST_CUTOFF_NOTIFY_LINE).toBe(NOTE);
    expect(END_COPY["gift-season"].body).toBe(BASE);
  });
  it("is unchanged before the cutoff", () => {
    expect(endCopyFor("gift-season", false, BEFORE).body).toBe(BASE);
  });
  it("appends the gift note line after the cutoff", () => {
    expect(endCopyFor("gift-season", false, AFTER).body).toBe(`${BASE} ${NOTE}`);
    expect(endCopyFor("gift-season", false, AFTER).body).not.toMatch(/\u2014|\bbox\b/i);
  });
  it("never doubles up", () => {
    const once = giftSeasonPanelBody(BASE, AFTER);
    expect(giftSeasonPanelBody(once, AFTER)).toBe(once);
    expect(giftSeasonPanelBody(`${BASE} ${NOTE}`, AFTER).split(NOTE).length).toBe(2);
  });
  it("leaves other panels and the shared constant alone", () => {
    endCopyFor("gift-season", false, AFTER);
    expect(END_COPY["gift-season"].body).toBe(BASE);
    expect(endCopyFor("gifts", false, AFTER)).toBe(END_COPY.gifts);
    expect(endCopyFor("reserve", false, AFTER).body).not.toContain(NOTE);
  });
  it("renders in the blog end panel and the Letter end card on the render clock", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const html = () => renderToStaticMarkup(
      <BlogCommerceProvider slug="t" template="blog" giftLead>
        <EndPanel copy={endCopyFor("gift-season")} placement="end_before_row" />
        <LetterEndCard copy={endCopyFor("gift-season")} />
      </BlogCommerceProvider>,
    );
    vi.setSystemTime(BEFORE);
    expect(html()).not.toContain(NOTE);
    vi.setSystemTime(AFTER);
    const after = html();
    expect(after.split(NOTE).length - 1).toBe(2);
    expect(after).toContain(`${BASE} ${NOTE}`.replace(/'/g, "&#x27;"));
  });
});
