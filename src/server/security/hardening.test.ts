// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { cameFromEmailLink } from "@/lib/auth-flows/flows";
import { isPrivateAddress, webhookUrlProblem } from "@/lib/developers/webhook-url";
import { permissionsBeyond } from "@/lib/merchant/permissions";
import { isPushEndpoint } from "@/lib/pwa/push-endpoint";
import { BlockedAddressError, pinnedLookup, pinnedPost } from "@/server/api/pinned-post";
import { cronAuthorised } from "@/server/security/cron";
import { MemoryLimitStore, overLimit, setLimitStore } from "@/server/security/rate-limit";

vi.mock("server-only", () => ({}));

afterEach(() => {
  vi.unstubAllEnvs();
  setLimitStore(null);
});

describe("scheduled jobs", () => {
  const call = (authorization?: string) =>
    cronAuthorised(new Request("https://x.test", { headers: authorization ? { authorization } : {} }));
  it("need the exact secret, and are closed when none is set", () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    expect(call("Bearer s3cret")).toBe(true);
    expect(call("Bearer s3cre")).toBe(false);
    expect(call()).toBe(false);
    vi.stubEnv("CRON_SECRET", "");
    expect(call("Bearer ")).toBe(false);
  });
});

describe("push endpoints", () => {
  it("accepts browser vendors only", () => {
    expect(isPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(true);
    expect(isPushEndpoint("https://web.push.apple.com/abc")).toBe(true);
    expect(isPushEndpoint("https://wns2-par02p.notify.windows.com/w/?token=x")).toBe(true);
    for (const bad of [
      "https://evil.test/x",
      "https://fcm.googleapis.com.evil.test/x",
      "https://evilpush.apple.com/x",
      "http://fcm.googleapis.com/x",
      "https://fcm.googleapis.com:8443/x",
      "https://169.254.169.254/latest",
    ])
      expect(isPushEndpoint(bad), bad).toBe(false);
  });
});

describe("webhook delivery", () => {
  it("treats every internal address form as private", () => {
    for (const a of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "198.18.0.1", "::1", "::ffff:10.0.0.1", "::7f00:1", "fe80::1", "febf::1", "fd00::1", "ff02::1", "64:ff9b::a00:1", "2002:a00:1::"])
      expect(isPrivateAddress(a), a).toBe(true);
    for (const a of ["8.8.8.8", "198.51.100.7", "2606:4700::1111"]) expect(isPrivateAddress(a), a).toBe(false);
  });

  it("refuses literal internal addresses", async () => {
    expect(webhookUrlProblem("https://[::1]/hook")).not.toBeNull();
    await expect(pinnedPost("https://127.0.0.1/hook", {}, "{}")).rejects.toBeInstanceOf(BlockedAddressError);
  });

  it("refuses a public name that resolves inside our network", async () => {
    // "localhost" style names are caught by name; this one is only caught by its address.
    await expect(pinnedPost("https://localtest.invalid/hook", {}, "{}", 3000)).rejects.toBeInstanceOf(BlockedAddressError);
  });

  it("connects only to the address that was checked", () => {
    const seen = vi.fn();
    const checked = [{ address: "203.0.113.9", family: 4 }];
    pinnedLookup(checked)("rebind.test", {}, seen as never);
    pinnedLookup(checked)("rebind.test", { all: true }, seen as never);
    expect(seen.mock.calls).toEqual([
      [null, "203.0.113.9", 4],
      [null, checked],
    ]);
  });
});

describe("password reset", () => {
  const now = 1_800_000_000_000;
  const at = (method: string, minutesAgo: number) => ({ method, timestamp: now / 1000 - minutesAgo * 60 });
  it("works only straight after an emailed link", () => {
    expect(cameFromEmailLink([at("otp", 2)], now)).toBe(true);
    expect(cameFromEmailLink([at("otp", 2), at("totp", 1)], now)).toBe(true);
    expect(cameFromEmailLink([at("otp", 90)], now)).toBe(false);
    expect(cameFromEmailLink([at("password", 1), at("totp", 1)], now)).toBe(false);
    expect(cameFromEmailLink([], now)).toBe(false);
    expect(cameFromEmailLink(["password"], now)).toBe(false);
  });
});

describe("team permissions", () => {
  it("nobody gives access they do not have", () => {
    const manager = { role: "merchant_staff", permissions: ["manage_team", "create_shipments"] };
    expect(permissionsBeyond(manager, ["create_shipments", "view_billing", "manage_api"])).toEqual(["view_billing", "manage_api"]);
    expect(permissionsBeyond({ role: "merchant_owner", permissions: [] }, ["view_billing"])).toEqual([]);
  });
});

describe("form limits", () => {
  it("lets people through, stops scripts, and stays open if the limiter is down", async () => {
    setLimitStore(new MemoryLimitStore());
    const rule = { max: 2, windowSeconds: 3600 };
    expect(await overLimit(["k", rule])).toBeNull();
    expect(await overLimit(["k", rule])).toBeNull();
    expect(await overLimit(["k", rule])).toMatch(/Too many attempts/);
    const down = () => Promise.reject(new Error("db down"));
    setLimitStore({ hit: down, peek: down });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await overLimit(["k", rule])).toBeNull();
  });
});
