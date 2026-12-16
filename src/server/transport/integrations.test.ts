import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { canActivate, INTEGRATION_PROVIDERS, providerById } from "./integrations";

describe("transport partner integrations", () => {
  it("lets the implemented adapters be switched on for their purpose and mode", () => {
    expect(canActivate("manual", "booking", "road")).toBeNull();
    expect(canActivate("aviationstack", "status", "air")).toBeNull();
  });

  it("refuses a purpose or mode the provider doesn't cover", () => {
    expect(canActivate("aviationstack", "booking", "air")).toMatch(/can't be used for booking/);
    expect(canActivate("aviationstack", "status", "road")).toMatch(/isn't available for road/);
    expect(canActivate("nope", "status", "air")).toBe("Unknown provider.");
  });

  it("keeps providers without an adapter inactive (client decision §8)", () => {
    expect(canActivate("partner_api", "booking", "air")).toMatch(/no adapter yet/);
  });

  it("has unique provider ids", () => {
    const ids = INTEGRATION_PROVIDERS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(providerById("manual")?.implemented).toBe(true);
  });
});
