import { describe, expect, it } from "vitest";

import { maskAccountNumber } from "./mask";

describe("maskAccountNumber", () => {
  it("keeps only the last 4 digits", () => {
    expect(maskAccountNumber("0123456789")).toBe("••••••6789");
  });
  it("masks short values completely and handles empty input", () => {
    expect(maskAccountNumber("1234")).toBe("••••");
    expect(maskAccountNumber(null)).toBeNull();
    expect(maskAccountNumber("")).toBeNull();
  });
});
