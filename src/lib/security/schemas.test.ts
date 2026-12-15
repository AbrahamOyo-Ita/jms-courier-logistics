import { describe, expect, it } from "vitest";

import { enrolTotpSchema, loginTotpSchema } from "./schemas";

describe("security schemas", () => {
  it("accepts a 6-digit sign-in code and drops unsafe next paths", () => {
    expect(loginTotpSchema.parse({ code: "123456", next: "/admin" })).toEqual({ code: "123456", next: "/admin" });
    expect(loginTotpSchema.parse({ code: "123456", next: "//evil.example" }).next).toBeUndefined();
    expect(loginTotpSchema.safeParse({ code: "12345" }).success).toBe(false);
    expect(loginTotpSchema.safeParse({ code: "12a456" }).success).toBe(false);
  });
  it("defaults the factor name", () => {
    expect(enrolTotpSchema.parse({}).friendlyName).toBe("Authenticator app");
    expect(enrolTotpSchema.parse({ friendlyName: "  Work phone " }).friendlyName).toBe("Work phone");
    expect(enrolTotpSchema.safeParse({ friendlyName: "x".repeat(41) }).success).toBe(false);
  });
});
