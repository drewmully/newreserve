import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/tracking", () => ({
  trackEvent: vi.fn().mockResolvedValue(undefined),
  getClientAnonymousId: vi.fn(() => "anon"),
}));
vi.mock("@/lib/firebase", () => ({ auth: null, db: null, storage: null }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/lp/reserve/reveal/p1",
  useSearchParams: () => new URLSearchParams(),
}));

import { RevealBrick, buildProfileRecap } from "@/app/lp/reserve/reveal/[profileId]/RevealBrick";

const baseProps = {
  profileId: "p1",
  bucket: "classic" as const,
  quizLineItemProps: {
    styleBucket: null,
    styleLabel: null,
    categoryPrefs: [],
    fit: null,
    topSize: null,
    bottomSize: null,
    favoriteBrands: [],
    playFrequency: null,
  },
  alreadyConverted: false,
};

describe("reveal tier picker renewal line", () => {
  it("reads the renewal price from the live Reserve value", () => {
    render(
      <RevealBrick {...baseProps} liveTierValues={{ discovery: 50, signature: 125, reserve: 260 }} />,
    );
    expect(screen.getByText("All three renew at $260 / quarter after the first.")).toBeInTheDocument();
  });

  it("falls back to $250 when the live price is unavailable", () => {
    render(<RevealBrick {...baseProps} liveTierValues={null} />);
    expect(screen.getByText("All three renew at $250 / quarter after the first.")).toBeInTheDocument();
  });

  it("shows no cancel terms anywhere (CMO: none until Drew decides)", () => {
    const { container } = render(<RevealBrick {...baseProps} liveTierValues={null} />);
    expect(container.textContent).not.toMatch(/cancel/i);
  });

  it("puts only the two reassurance lines directly under the CTA", () => {
    render(<RevealBrick {...baseProps} liveTierValues={null} />);
    expect(screen.getByTestId("reveal-reassurance")).toHaveTextContent(
      "Free size exchanges · Four times a year",
    );
  });

  it("shows three chips, without the Free size exchanges chip", () => {
    const { container } = render(<RevealBrick {...baseProps} liveTierValues={null} />);
    const chips = Array.from(container.querySelectorAll("ul > li")).map((li) => li.textContent);
    expect(chips).toEqual(["4 to 6 pieces", "Tuned to your style and size", "Fit confirmed first"]);
  });
});

describe("reveal personal recap", () => {
  it("builds the recap from style, top and waist", () => {
    expect(buildProfileRecap({ styleLabel: "Modern / Athletic", topSize: "M", bottomSize: "34" })).toBe(
      "Modern / Athletic · Top M · Waist 34",
    );
  });

  it("skips missing fields and hides the line when nothing is available", () => {
    expect(buildProfileRecap({ styleLabel: null, topSize: "L", bottomSize: null })).toBe("Top L");
    expect(buildProfileRecap({ styleLabel: null, topSize: " ", bottomSize: null })).toBeNull();
    render(<RevealBrick {...baseProps} liveTierValues={null} />);
    expect(screen.queryByTestId("reveal-recap")).toBeNull();
  });

  it("renders the recap under the kicker when the profile has it", () => {
    render(
      <RevealBrick
        {...baseProps}
        quizLineItemProps={{ ...baseProps.quizLineItemProps, styleLabel: "Classic", topSize: "XL", bottomSize: "36" }}
        liveTierValues={null}
      />,
    );
    expect(screen.getByTestId("reveal-recap")).toHaveTextContent("Classic · Top XL · Waist 36");
  });
});

describe("reveal brand bar", () => {
  it("links the wordmark home and adds no nav", () => {
    const { container } = render(<RevealBrick {...baseProps} liveTierValues={null} />);
    const header = container.querySelector("header")!;
    expect(header.querySelectorAll("a")).toHaveLength(1);
    expect(header.querySelector("a")).toHaveAttribute("href", "/");
    expect(header.querySelector("nav")).toBeNull();
  });
});
