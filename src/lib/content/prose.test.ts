import { describe, expect, it } from "vitest";

import { plainText, readingMinutes, wordCount, type ProseSection } from "./prose";

const doc: ProseSection[] = [
  {
    id: "a",
    heading: "One two",
    body: ["three four five", { list: ["six", "seven"] }, { note: "eight", title: "nine" }],
  },
];

describe("prose helpers", () => {
  it("counts words across every block kind", () => {
    expect(wordCount(doc)).toBe(9);
  });
  it("never reports less than one minute", () => {
    expect(readingMinutes(doc)).toBe(1);
  });
  it("reads about 220 words a minute", () => {
    const long: ProseSection[] = [{ id: "x", heading: "h", body: [Array(659).fill("w").join(" ")] }];
    expect(readingMinutes(long)).toBe(3);
  });
  it("flattens to plain text", () => {
    expect(plainText(doc)).toContain("six seven");
  });
});
