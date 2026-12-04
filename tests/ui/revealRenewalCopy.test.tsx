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

import { RevealBrick } from "@/app/lp/reserve/reveal/[profileId]/RevealBrick";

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
  it("reads the renewal price from the live Reserve value and matches /subscription cancel terms", () => {
    render(
      <RevealBrick {...baseProps} liveTierValues={{ discovery: 50, signature: 125, reserve: 260 }} />,
    );
    expect(
      screen.getByText(/All three renew at \$260 \/ quarter after the first\. Cancel anytime after your first quarter\./),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Cancel anytime\.$/)).toBeNull();
  });

  it("falls back to $250 when the live price is unavailable", () => {
    render(<RevealBrick {...baseProps} liveTierValues={null} />);
    expect(screen.getByText(/All three renew at \$250 \/ quarter after the first\./)).toBeInTheDocument();
  });
});
