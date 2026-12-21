/**
 * Copy rules for the gift recipient sizing page (/gift-sizing/[token]):
 * say "Reserve", never "box"; no ship-speed or retail-value claims; no
 * hard-coded prices or timelines; no em dashes.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  join(process.cwd(), "src/app/gift-sizing/[token]/GiftSizingClient.tsx"),
  "utf8",
);
// Drop block and line comments so only rendered copy and code remain.
const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("gift sizing page copy", () => {
  it("uses the approved Reserve lines", () => {
    expect(code).toContain("A Mully stylist picks your first");
    expect(code).not.toContain("ships once");
    expect(code).toContain("Mully Reserve · Gift");
    expect(code).toContain("A quarterly Reserve, picked by a Mully stylist for your fit.");
    expect(code).toContain("exchanges are free.");
  });

  it("has no box wording, ship-speed, retail-value or price claims", () => {
    expect(code).not.toMatch(/\bbox(es)?\b/i);
    expect(code).not.toMatch(/business days|ships? in \d|retail value|\$\d|\d+\+? ?minutes/i);
    expect(code).not.toContain("\u2014");
    expect(code).not.toContain("\\u00b7");
  });
});
