import { describe, expect, it } from "vitest";
import { shopCardPhoto } from "@/lib/shopProductPhotos";

const base = { slug: "test-towel", images: ["red.jpg", "green.jpg"] };

describe("shopCardPhoto", () => {
  it("leads with the first in-stock variant photo when the primary color is sold out", () => {
    expect(shopCardPhoto({ ...base, variants: [
      { availableForSale: true, currentlyNotInStock: true, image: "red.jpg" },
      { availableForSale: true, currentlyNotInStock: false, image: "green.jpg" },
    ] })).toBe("green.jpg");
  });
  it("keeps the primary photo when an in-stock variant uses it", () => {
    expect(shopCardPhoto({ ...base, variants: [
      { availableForSale: true, image: "red.jpg" },
      { availableForSale: true, image: "green.jpg" },
    ] })).toBe("red.jpg");
  });
  it("falls back to the primary photo when nothing is in stock", () => {
    expect(shopCardPhoto({ ...base, variants: [
      { availableForSale: false, image: "green.jpg" },
    ] })).toBe("red.jpg");
  });
});
