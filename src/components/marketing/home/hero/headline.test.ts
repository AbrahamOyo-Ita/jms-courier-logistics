import { describe, expect, it } from "vitest";

import slides from "@/content/seed/hero-slides.json";
import { headlineLines } from "./hero-slideshow";

describe("headlineLines", () => {
  it("breaks at the pause nearest the middle", () => {
    expect(headlineLines("Wherever it needs to go, we'll get it there.")).toEqual([
      "Wherever it needs to go,",
      "we'll get it there.",
    ]);
    expect(headlineLines("Send. Ship. Deliver. Anywhere in the world.")).toEqual([
      "Send. Ship. Deliver.",
      "Anywhere in the world.",
    ]);
    expect(headlineLines("Same-day delivery across the city.")).toEqual(["Same-day delivery across the city."]);
  });

  it("leaves a headline whole when its pause is too near one end", () => {
    expect(headlineLines("Know where your package is, always.")).toHaveLength(1);
  });

  it("fits every headline we ship into two lines", () => {
    for (const { headline } of slides) {
      const [first, second] = headlineLines(headline);
      if (second) expect(Math.max(first!.length, second.length), headline).toBeLessThanOrEqual(24);
      else expect(headline.length, headline).toBeLessThanOrEqual(40);
    }
  });
});
