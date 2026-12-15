import { describe, expect, it } from "vitest";

import { contextFromUser } from "./context";
import { devPersonaContext, devPreviewAllowed } from "./dev-personas";

describe("contextFromUser", () => {
  it("reads roles and approvals only from app_metadata", () => {
    const ctx = contextFromUser(
      {
        email_confirmed_at: "2026-12-14T00:00:00Z",
        app_metadata: { roles: ["rider", "nonsense", "rider"], approvals: { rider: "approved", merchant: "bogus" } },
        factors: [{ factor_type: "totp", status: "verified" }],
      },
      "aal2",
    );
    expect(ctx).toEqual({
      signedIn: true,
      emailConfirmed: true,
      roles: ["rider"],
      approvals: { rider: "approved" },
      aal: "aal2",
      mfaEnrolled: true,
    });
  });
  it("defaults to customer, aal1, no MFA", () => {
    const ctx = contextFromUser({ app_metadata: {}, factors: [{ factor_type: "totp", status: "unverified" }] }, null);
    expect(ctx).toMatchObject({ roles: ["customer"], aal: "aal1", mfaEnrolled: false, emailConfirmed: false });
  });
});

describe("dev personas", () => {
  it("are never allowed on Vercel production", () => {
    expect(devPreviewAllowed({ NODE_ENV: "production", PORTAL_DEV_PREVIEW: "true", VERCEL_ENV: "production" })).toBe(
      false,
    );
    expect(devPreviewAllowed({ NODE_ENV: "production" })).toBe(false);
    expect(devPreviewAllowed({ NODE_ENV: "production", PORTAL_DEV_PREVIEW: "true" })).toBe(true);
    expect(devPreviewAllowed({ NODE_ENV: "development" })).toBe(true);
  });
  it("unknown persona falls back to every role", () => {
    expect(devPersonaContext("nope").roles.length).toBeGreaterThan(10);
    expect(devPersonaContext("rider-pending")).toMatchObject({
      roles: ["customer"],
      approvals: { rider: "submitted" },
    });
  });
});
