import { describe, expect, it } from "vitest";

import { contrastRatio, passesAA } from "./contrast";

const T = {
  navy950: "#06122E",
  navy900: "#0A1A3F",
  blue800: "#142F7A",
  blue700: "#1B3FA0",
  blue500: "#2E63E6",
  gold500: "#F2A900",
  gold400: "#FFC21A",
  gold100: "#FFF4D1",
  white: "#FFFFFF",
  slate50: "#F4F6FA",
  slate100: "#E8ECF3",
  slate600: "#4A5670",
  slate900: "#111827",
  danger: "#DC2626",
};

describe("contrastRatio", () => {
  it("is 21 for black on white and 1 for identical colours", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#1B3FA0", "#1B3FA0")).toBeCloseTo(1, 5);
  });
});

/** Every text/background pair the design system uses must pass WCAG AA (A3). */
describe("brand token pairs pass WCAG AA", () => {
  const textPairs: [string, string, string][] = [
    ["body on page", T.slate900, T.slate50],
    ["body on card", T.slate900, T.white],
    ["muted on page", T.slate600, T.slate50],
    ["muted on card", T.slate600, T.white],
    ["muted on slate-100", T.slate600, T.slate100],
    ["white on primary button", T.white, T.blue700],
    ["white on blue-800 hover", T.white, T.blue800],
    ["link/highlight on white", T.blue500, T.white],
    ["highlight on page", T.blue500, T.slate50],
    ["navy on gold button", T.navy950, T.gold500],
    ["navy on gold-400 badge", T.navy950, T.gold400],
    ["gold-500 text on navy-900", T.gold500, T.navy900],
    ["gold-400 text on navy-900", T.gold400, T.navy900],
    ["white on navy-900", T.white, T.navy900],
    ["white on navy-950", T.white, T.navy950],
    ["navy on white pill", T.navy950, T.white],
    ["dark amber on gold-100", "#6B3F00", T.gold100],
    ["danger text on white", T.danger, T.white],
    ["success banner", T.white, "#0F6B32"],
  ];
  it.each(textPairs)("%s", (_name, fg, bg) => {
    expect(passesAA(fg, bg)).toBe(true);
  });

  it("gold text on white fails, which is why it is banned (A3)", () => {
    expect(passesAA(T.gold500, T.white)).toBe(false);
  });

  it("status pill text colours pass on their tints", () => {
    const pills: [string, string][] = [
      ["#173F8F", "#E6F0FF"],
      ["#25307A", "#E8ECFB"],
      ["#0C5560", "#E3F4F6"],
      ["#47279A", "#ECE7FD"],
      ["#1C2F66", "#E6EAF5"],
      ["#6B3F00", "#FFF4D1"],
      ["#0F6B32", "#E3F6EA"],
      ["#7A4300", "#FFF1DC"],
      ["#9B1C1C", "#FDE8E8"],
      ["#4A5670", "#F1F2F5"],
    ];
    for (const [fg, bg] of pills) expect(passesAA(fg, bg), `${fg} on ${bg}`).toBe(true);
  });
});
