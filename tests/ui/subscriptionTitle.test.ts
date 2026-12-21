/**
 * s41: /subscription gets its own title (it shared one with /lp/discover,
 * /lp/consult and /lp/subscription). Description, canonical and the /lp
 * pages stay as they were.
 */
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

vi.mock("@/lib/firebase", () => ({ app: {}, auth: null, db: null }));
vi.mock("../../src/app/lp/consult/ConsultQuizFirstClient", () => ({ default: () => null }));

import { metadata } from "../../src/app/subscription/page";

const TITLE = "Mully Reserve: Quarterly Golf Clothing Subscription | Mully";
const DESCRIPTION = "Take the 60-second style quiz and fit confirmed before anything ships. One stylist-picked Reserve each quarter, with free size exchanges.";
const SHARED = "Mully | Personalized golf apparel, curated by hand";

describe("/subscription metadata", () => {
  it("has its own title, mirrored into og and twitter", () => {
    expect(metadata.title).toBe(TITLE);
    expect(metadata.openGraph?.title).toBe(TITLE);
    expect((metadata.twitter as { title?: string })?.title).toBe(TITLE);
    expect((metadata.twitter as { card?: string })?.card).toBe("summary_large_image");
  });
  it("keeps the description and canonical", () => {
    expect(metadata.description).toBe(DESCRIPTION);
    expect(metadata.openGraph?.description).toBe(DESCRIPTION);
    expect((metadata.twitter as { description?: string })?.description).toBe(DESCRIPTION);
    expect(JSON.stringify(metadata.alternates)).toContain("/subscription");
  });
  it("title follows the copy rules", () => {
    expect(TITLE.length).toBeLessThanOrEqual(60);
    expect(TITLE).not.toMatch(/\u2014|\u2013|--|\$\d|\bbox(es)?\b/i);
  });
  it("leaves the /lp pages and the shared H1 alone", () => {
    for (const f of ["src/app/lp/discover/page.tsx", "src/app/lp/consult/page.tsx", "src/app/lp/subscription/page.tsx"]) {
      expect(readFileSync(f, "utf8"), f).toContain(SHARED);
    }
    expect(readFileSync("src/app/lp/consult/ConsultQuizFirstClient.tsx", "utf8")).toContain("Let&apos;s build your edit.");
  });
});
