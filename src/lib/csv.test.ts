import { describe, expect, it } from "vitest";

import { escapeCsvCell, toCsv } from "./csv";

describe("csv", () => {
  it("escapes quotes, commas and newlines", () => {
    expect(escapeCsvCell('He said "hi"')).toBe('"He said ""hi"""');
    expect(escapeCsvCell("Calabar, Cross River")).toBe('"Calabar, Cross River"');
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
  });
  it("neutralises spreadsheet formulas", () => {
    expect(escapeCsvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(escapeCsvCell("+2348031234567")).toBe("'+2348031234567");
    expect(escapeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
  });
  it("leaves numbers alone, including negatives", () => {
    expect(escapeCsvCell(-1250)).toBe("-1250");
    expect(escapeCsvCell(0)).toBe("0");
  });
  it("renders null/undefined as empty and dates as ISO", () => {
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(undefined)).toBe("");
    expect(escapeCsvCell(new Date("2026-12-13T00:00:00Z"))).toBe("2026-12-13T00:00:00.000Z");
  });
  it("builds a BOM-prefixed CRLF document", () => {
    const csv = toCsv(
      ["A", "B"],
      [
        [1, "x"],
        [2, null],
      ],
    );
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv.slice(1)).toBe("A,B\r\n1,x\r\n2,");
  });
});
