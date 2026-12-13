import { describe, expect, it } from "vitest";

import { dialCode, formatAsYouType, parsePhone } from "./phone";

describe("phone", () => {
  it("dial codes for launch markets", () => {
    expect(dialCode("NG")).toBe("+234");
    expect(dialCode("GH")).toBe("+233");
  });
  it("parses Nigerian local and international formats to E.164", () => {
    expect(parsePhone("0803 123 4567", "NG")).toMatchObject({ valid: true, e164: "+2348031234567" });
    expect(parsePhone("+234 803 123 4567", "NG")).toMatchObject({ valid: true, e164: "+2348031234567" });
  });
  it("parses Ghanaian numbers", () => {
    expect(parsePhone("024 123 4567", "GH")).toMatchObject({ valid: true, e164: "+233241234567" });
  });
  it("accepts an international number while another country is selected", () => {
    expect(parsePhone("+233241234567", "NG")).toMatchObject({ valid: true, country: "GH" });
  });
  it("rejects empty and invalid input", () => {
    expect(parsePhone("   ", "NG")).toEqual({ valid: false, reason: "empty" });
    expect(parsePhone("12345", "NG")).toEqual({ valid: false, reason: "invalid" });
  });
  it("formats as you type", () => {
    expect(formatAsYouType("08031234567", "NG")).toMatch(/0803/);
  });
});
