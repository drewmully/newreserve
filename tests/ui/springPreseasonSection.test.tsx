/**
 * Spring Reserve pre-season section: gate (date window + ?spring_preview=1 on
 * non-production only), copy rules, and the capture posting to the existing
 * /api/shop/signup route with the spring-preseason source.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { trackEvent } = vi.hoisted(() => ({ trackEvent: vi.fn(async () => {}) }));
vi.mock("@/lib/tracking", () => ({ trackEvent }));
vi.mock("@/lib/visitorIdentified", () => ({ signalVisitorIdentified: () => {} }));

import { SpringPreseason, SpringPreseasonSection } from "@/components/spring/SpringPreseason";
import {
  SPRING_BRANDS,
  SPRING_COPY,
  SPRING_PRESEASON,
  isSpringPreseasonLive,
  isSpringPreviewParam,
  springPreviewAllowed,
} from "@/lib/springPreseason";
import { SHOP_SIGNUP_SOURCES, shopSignupSource } from "@/lib/shopSignup";

const setSearch = (s: string) => window.history.replaceState(null, "", `/${s}`);
afterEach(() => { setSearch(""); trackEvent.mockClear(); vi.restoreAllMocks(); });

describe("spring pre-season gate", () => {
  it("opens 2027-01-12 00:00 ET with no end", () => {
    expect(SPRING_PRESEASON).toEqual({ start: "2027-01-12T05:00:00Z", end: null });
    // 1/11 23:59 ET is off, 1/12 00:01 ET is on.
    expect(isSpringPreseasonLive(new Date("2027-01-12T04:59:00Z"))).toBe(false);
    expect(isSpringPreseasonLive(new Date("2027-01-12T05:01:00Z"))).toBe(true);
    expect(isSpringPreseasonLive(new Date("2027-01-12T05:00:00Z"))).toBe(true);
    expect(isSpringPreseasonLive(new Date("2026-12-28T17:00:00Z"))).toBe(false);
    expect(isSpringPreseasonLive(new Date("2027-06-01T12:00:00Z"))).toBe(true);
  });
  it("is off whatever the date when start is null", () => {
    expect(isSpringPreseasonLive(new Date("2027-01-20T12:00:00Z"), { start: null, end: null })).toBe(false);
  });
  it("opens at start and closes at end", () => {
    const w = { start: "2027-01-15T05:00:00Z", end: "2027-03-01T05:00:00Z" };
    expect(isSpringPreseasonLive(new Date("2027-01-15T04:59:59Z"), w)).toBe(false);
    expect(isSpringPreseasonLive(new Date("2027-01-15T05:00:00Z"), w)).toBe(true);
    expect(isSpringPreseasonLive(new Date("2027-03-01T05:00:00Z"), w)).toBe(false);
    expect(isSpringPreseasonLive(new Date("2027-06-01T00:00:00Z"), { start: w.start, end: null })).toBe(true);
  });
  it("accepts only ?spring_preview=1, and never on production", () => {
    expect(isSpringPreviewParam("?spring_preview=1")).toBe(true);
    for (const s of ["", "?spring_preview=0", "?spring_preview=true", "?x=1"]) expect(isSpringPreviewParam(s)).toBe(false);
    expect(springPreviewAllowed({ VERCEL_ENV: "production" })).toBe(false);
    expect(springPreviewAllowed({ VERCEL_ENV: "preview" })).toBe(true);
    expect(springPreviewAllowed({})).toBe(true);
  });
  it("renders nothing on the server when not live (keeps the page static)", () => {
    expect(renderToStaticMarkup(<SpringPreseason live={false} previewAllowed joinHref="#build" placement="home" />)).toBe("");
  });
  it("shows with ?spring_preview=1 on a preview deploy, not on production or without the param", () => {
    setSearch("?spring_preview=1");
    const { unmount } = render(<SpringPreseason live={false} previewAllowed={false} joinHref="#build" placement="home" />);
    expect(screen.queryByTestId("spring-preseason")).toBeNull();
    unmount();
    render(<SpringPreseason live={false} previewAllowed joinHref="#build" placement="home" />);
    expect(screen.getByTestId("spring-preseason")).toBeTruthy();
    expect(trackEvent).toHaveBeenCalledWith("spring_preseason_view", { properties: { placement: "home", preview: true } });
  });
  it("renders server-side when live", () => {
    expect(renderToStaticMarkup(<SpringPreseason live previewAllowed={false} joinHref="#build" placement="home" />)).toContain(SPRING_COPY.headline);
  });
});

describe("spring pre-season copy", () => {
  const html = renderToStaticMarkup(<SpringPreseasonSection joinHref="#build" placement="home" />);
  const text = html.replace(/<[^>]+>/g, " ");
  it("follows the copy rules: no em dashes, no box, no prices, dates, offers or timelines", () => {
    expect(text).not.toMatch(/\u2014|\u2013/);
    expect(text).not.toMatch(/\bbox\b/i);
    expect(text).not.toMatch(/\$\d/);
    expect(text).not.toMatch(/\b(January|February|March|April|Jan|Feb|Mar|Apr)\b/);
    expect(text).not.toMatch(/\d+\s*(pieces|days|weeks)/i);
    expect(text).not.toMatch(/discount|% off|free gift|cancel|ships in|delivery/i);
  });
  it("names no brands in the brands card (the Spring buy isn't confirmed) and no brands anywhere", () => {
    expect(SPRING_COPY.cards[2]).toMatchObject({ title: "The brands you know", body: "Familiar names from past Reserve seasons, picked for your fit." });
    for (const b of SPRING_BRANDS) expect(text).not.toContain(b);
  });
  it("promises a first look, not an opening", () => {
    expect(SPRING_COPY.captureBody).toBe("We'll send you a first look at Spring Reserve.");
    expect(SPRING_COPY.done).toBe("You're on the list. We'll send you a first look at Spring Reserve.");
    expect(JSON.stringify(SPRING_COPY)).not.toMatch(/when Spring Reserve opens/);
    expect(text).not.toMatch(/opens/);
  });
  it("keeps the Reserve join CTA primary and every card in the same format", () => {
    expect(html).toContain('href="#build"');
    expect(text).toContain(SPRING_COPY.joinCta);
    expect(SPRING_COPY.cards).toHaveLength(3);
    for (const c of SPRING_COPY.cards) {
      expect(Object.keys(c).sort()).toEqual(["alt", "body", "image", "kicker", "title"]);
      expect(c.image).toMatch(/^\/real\//);
    }
  });
});

describe("spring first-look capture", () => {
  it("is an allowlisted shop signup source with its own interest", () => {
    expect(shopSignupSource("spring-preseason")).toBe("spring-preseason");
    expect(SHOP_SIGNUP_SOURCES["spring-preseason"].interest).toBe("spring");
  });
  it("posts email + consent to /api/shop/signup and confirms", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    render(<SpringPreseasonSection joinHref="#build" placement="home" />);
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "a@example.com" } });
    fireEvent.click(screen.getByRole("checkbox"));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: SPRING_COPY.captureButton })); });
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe(SPRING_COPY.done));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/shop/signup");
    expect(JSON.parse(String((init as RequestInit).body))).toMatchObject({ stage: "email", source: "spring-preseason", interest: "spring", email: "a@example.com", consent: true });
    expect(trackEvent).toHaveBeenCalledWith("email_submitted", expect.objectContaining({ properties: expect.objectContaining({ source: "spring_preseason" }) }));
  });
});

describe("spring pre-season placement", () => {
  const read = (p: string) => readFileSync(join(__dirname, "..", "..", p), "utf8");
  it("sits after the builder on the homepage and after the quiz on /subscription", () => {
    const home = read("src/app/_home/SubscriptionHome.tsx");
    expect(home.indexOf("<SpringPreseason")).toBeGreaterThan(home.indexOf('id="build"'));
    const sub = read("src/app/subscription/page.tsx");
    expect(sub).toContain('joinHref="#quiz"');
  });
});

describe("spring card photos", () => {
  it("uses a different photo on every card (the brands card is not a second polo)", () => {
    const images = SPRING_COPY.cards.map((c) => c.image);
    expect(new Set(images).size).toBe(images.length);
    expect(SPRING_COPY.cards[2].image).toBe("/real/season-winter.webp");
  });
});
