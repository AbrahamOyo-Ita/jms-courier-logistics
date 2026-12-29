import { describe, expect, it } from "vitest";

import { canRemoveRole, inviteRedirectUrl, inviteStatus, officeCountry, staffInviteSchema } from "./schema";

const ok = (v: unknown) => staffInviteSchema.safeParse(v);
const errors = (v: unknown) => {
  const r = ok(v);
  return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path.join("."), i.message]));
};

describe("staffInviteSchema", () => {
  it("accepts a support agent without scope and normalises email and empties", () => {
    const r = staffInviteSchema.parse({
      email: "  Ada@JMS.Example ",
      roles: ["support_agent", "support_agent"],
      countryCode: "",
      officeId: "",
    });
    expect(r).toEqual({ email: "ada@jms.example", roles: ["support_agent"], countryCode: null, officeId: null });
  });

  it("requires at least one known staff role", () => {
    expect(errors({ email: "a@b.co", roles: [] }).roles).toMatch(/at least one/);
    expect(ok({ email: "a@b.co", roles: ["customer"] }).success).toBe(false);
    expect(ok({ email: "a@b.co", roles: ["rider"] }).success).toBe(false);
  });

  it("country admins need a country, office managers an office", () => {
    expect(errors({ email: "a@b.co", roles: ["country_admin"] }).countryCode).toBeTruthy();
    expect(ok({ email: "a@b.co", roles: ["country_admin"], countryCode: "GH" }).success).toBe(true);
    expect(errors({ email: "a@b.co", roles: ["office_manager"] }).officeId).toBeTruthy();
    expect(ok({ email: "a@b.co", roles: ["office_manager"], officeId: "calabar-head-office" }).success).toBe(true);
  });

  it("rejects unknown scopes, mismatched office country and scoped super admins", () => {
    expect(ok({ email: "a@b.co", roles: ["support_agent"], countryCode: "US" }).success).toBe(false);
    // Offices live in the database: the form only checks the ID's shape, and inviteStaff
    // checks that the office exists and is in the chosen country.
    expect(ok({ email: "a@b.co", roles: ["support_agent"], officeId: "Not An Office!" }).success).toBe(false);
    expect(officeCountry("calabar-head-office")).toBe("NG");
    expect(
      errors({ email: "a@b.co", roles: ["office_manager"], countryCode: "GH", officeId: "calabar-head-office" })
        .officeId,
    ).toMatch(/different country/);
    expect(errors({ email: "a@b.co", roles: ["super_admin"], countryCode: "NG" }).roles).toMatch(/can't be scoped/);
  });
});

describe("canRemoveRole", () => {
  it("blocks removing your own super_admin role", () => {
    expect(canRemoveRole("me", { userId: "me", role: "super_admin" }).ok).toBe(false);
    expect(canRemoveRole("me", { userId: "me", role: "support_agent" }).ok).toBe(true);
    expect(canRemoveRole("me", { userId: "other", role: "super_admin" }).ok).toBe(true);
  });
  it("only manages staff roles", () => {
    expect(canRemoveRole("me", { userId: "other", role: "customer" }).ok).toBe(false);
  });
});

describe("inviteStatus", () => {
  const base = { accepted_at: null, revoked_at: null, user_id: null, expires_at: "2030-01-01T00:00:00Z" };
  it("reports each state", () => {
    const now = Date.parse("2029-01-01T00:00:00Z");
    expect(inviteStatus(base, now)).toBe("pending");
    expect(inviteStatus({ ...base, user_id: "u" }, now)).toBe("account_created");
    expect(inviteStatus({ ...base, revoked_at: "x" }, now)).toBe("revoked");
    expect(inviteStatus({ ...base, accepted_at: "x" }, now)).toBe("accepted");
    expect(inviteStatus(base, Date.parse("2031-01-01T00:00:00Z"))).toBe("expired");
  });
});

it("builds the invite redirect through /auth/confirm", () => {
  expect(inviteRedirectUrl("https://www.jmslogistics.com/")).toBe(
    "https://www.jmslogistics.com/auth/confirm?next=%2Freset-password%3Finvite%3D1",
  );
});
