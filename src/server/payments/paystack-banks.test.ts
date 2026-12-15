// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { namesLookAlike, resolveAccount } from "./paystack-banks";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("resolveAccount", () => {
  it("validates input before calling Paystack", async () => {
    expect(await resolveAccount("123", "058")).toMatchObject({ ok: false, reason: "invalid" });
  });
  it("says so honestly when Paystack isn't configured", async () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "");
    expect(await resolveAccount("0123456789", "058")).toMatchObject({ ok: false, reason: "unavailable" });
  });
  it("returns the account name from Paystack", async () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "sk_test_x");
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ status: true, data: { account_name: "ADA OBI" } })),
    );
    vi.stubGlobal("fetch", fetchMock);
    expect(await resolveAccount("0123456789", "058")).toEqual({
      ok: true,
      accountName: "ADA OBI",
      accountNumber: "0123456789",
      bankCode: "058",
    });
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain("account_number=0123456789&bank_code=058");
  });
  it("maps a 422 to not found", async () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "sk_test_x");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ status: false }), { status: 422 })),
    );
    expect(await resolveAccount("0123456789", "058")).toMatchObject({ ok: false, reason: "not_found" });
  });
});

describe("namesLookAlike", () => {
  it("matches two shared name words in any order", () => {
    expect(namesLookAlike("OBI ADAEZE CHIOMA", "Adaeze Obi")).toBe(true);
    expect(namesLookAlike("JOHN SMITH", "Adaeze Obi")).toBe(false);
  });
});
