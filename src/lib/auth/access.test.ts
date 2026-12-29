import { describe, expect, it } from "vitest";

import {
  ANONYMOUS,
  accessiblePortals,
  decideAccess,
  homePath,
  needsSession,
  postLoginPath,
  safeNext,
  type AccessContext,
} from "./access";
import type { Role } from "./roles";

const user = (roles: Role[], extra: Partial<AccessContext> = {}): AccessContext => ({
  signedIn: true,
  emailConfirmed: true,
  roles,
  approvals: {},
  aal: "aal1",
  mfaEnrolled: false,
  ...extra,
});

const customer = user(["customer"]);
const riderOk = user(["customer", "rider"], { approvals: { rider: "approved" } });
const riderPending = user(["customer"], { approvals: { rider: "submitted" } });
const riderDraft = user(["customer"], { approvals: { rider: "draft" } });
const riderSuspended = user(["customer", "rider"], { approvals: { rider: "suspended" } });
const merchantNew = user(["merchant_owner"], { approvals: { merchant: "draft" } });
const merchantOk = user(["merchant_owner"], { approvals: { merchant: "approved" } });
const partnerOk = user(["partner_admin"], { approvals: { partner: "approved" } });
const partnerPending = user(["customer"], { approvals: { partner: "submitted" } });
const staffNoMfa = user(["support_agent"]);
const staffAal1 = user(["support_agent"], { mfaEnrolled: true });
const staff = user(["support_agent"], { mfaEnrolled: true, aal: "aal2" });

const go = (path: string, ctx: AccessContext) => {
  const d = decideAccess(path, ctx);
  return d.action === "allow" ? "allow" : d.to;
};

describe("each role lands on the right portal", () => {
  it.each([
    ["customer", customer, "/app"],
    ["approved rider", riderOk, "/rider"],
    ["rider under review", riderPending, "/pending-approval"],
    ["rider mid-application", riderDraft, "/partners/apply/rider"],
    ["suspended rider", riderSuspended, "/pending-approval"],
    ["new merchant (limited)", merchantNew, "/biz"],
    ["approved merchant", merchantOk, "/biz"],
    ["approved partner company", partnerOk, "/partner"],
    ["partner under review", partnerPending, "/pending-approval"],
    ["staff with 2FA", staff, "/admin"],
  ])("%s → %s", (_, ctx, expected) => {
    expect(homePath(ctx)).toBe(expected);
  });

  it("multi-role users get every approved portal in the switcher", () => {
    const multi = user(["customer", "merchant_owner", "rider", "partner_staff"], {
      approvals: { rider: "approved", merchant: "approved", partner: "submitted" },
    });
    expect(accessiblePortals(multi)).toEqual(["app", "biz", "rider"]);
    expect(homePath(multi)).toBe("/rider");
  });

  it("staff land on admin, other portals don't win", () => {
    expect(homePath(user(["customer", "super_admin"], { mfaEnrolled: true, aal: "aal2" }))).toBe("/admin");
  });
});

describe("unapproved partners cannot reach any job or payout screen", () => {
  const riderScreens = ["/rider", "/rider/scan", "/rider/earnings", "/rider/jobs/123"];
  const partnerScreens = ["/partner", "/partner/handover", "/partner/settlements"];

  it.each(riderScreens)("pending rider: %s → pending approval", (path) => {
    expect(go(path, riderPending)).toBe("/pending-approval");
    expect(go(path, riderSuspended)).toBe("/pending-approval");
  });
  it.each(riderScreens)("draft rider: %s → back to the application", (path) => {
    expect(go(path, riderDraft)).toBe("/partners/apply/rider");
  });
  it.each(riderScreens)("customer who never applied: %s → home", (path) => {
    expect(go(path, customer)).toBe("/app");
  });
  it.each(partnerScreens)("pending partner: %s → pending approval", (path) => {
    expect(go(path, partnerPending)).toBe("/pending-approval");
  });
  it("partner role without approval (e.g. suspended company) is blocked", () => {
    const suspended = user(["partner_admin"], { approvals: { partner: "suspended" } });
    expect(go("/partner/settlements", suspended)).toBe("/pending-approval");
  });
  it("approved rider and partner get in", () => {
    expect(go("/rider/earnings", riderOk)).toBe("allow");
    expect(go("/partner/settlements", partnerOk)).toBe("allow");
  });
});

describe("business limited access until KYB is approved", () => {
  it.each(["/biz", "/biz/verification", "/biz/account", "/biz/account/profile"])("allows %s", (p) => {
    expect(go(p, merchantNew)).toBe("allow");
  });
  it.each(["/biz/shipments", "/biz/shipments/new", "/biz/wallet", "/biz/bulk", "/biz/developers", "/biz/team"])(
    "blocks %s",
    (p) => {
      expect(go(p, merchantNew)).toBe("/biz/verification");
    },
  );
  it("approved businesses open everything", () => {
    expect(go("/biz/wallet", merchantOk)).toBe("allow");
  });
});

describe("guards", () => {
  it("anonymous visitors are sent to login with next", () => {
    expect(go("/app/shipments?x=1", ANONYMOUS)).toBe("/login?next=%2Fapp%2Fshipments%3Fx%3D1");
    expect(go("/onboarding", ANONYMOUS)).toBe("/login?next=%2Fonboarding");
    expect(go("/", ANONYMOUS)).toBe("allow");
    expect(go("/login", ANONYMOUS)).toBe("allow");
  });
  it("signed-in users skip login and signup", () => {
    expect(go("/login", customer)).toBe("/app");
    expect(go("/signup/business", riderOk)).toBe("/rider");
  });
  it("unconfirmed email cannot reach portals", () => {
    expect(go("/app", user(["customer"], { emailConfirmed: false }))).toBe("/verify-email");
  });
  it("wrong portal sends you home", () => {
    expect(go("/admin", customer)).toBe("/app");
    expect(go("/biz", customer)).toBe("/app");
  });
  it("staff must enrol and use 2FA", () => {
    expect(go("/admin", staffNoMfa)).toBe("/account/security/two-factor?required=1&next=%2Fadmin");
    expect(go("/admin/staff", staffAal1)).toBe("/login/two-factor?next=%2Fadmin%2Fstaff");
    expect(go("/account/security/two-factor", staffNoMfa)).toBe("allow");
    expect(go("/login/two-factor", staffAal1)).toBe("allow");
    expect(go("/admin", staff)).toBe("allow");
    // A customer portal visit by a staff member still needs 2FA.
    expect(go("/app", user(["customer", "support_agent"]))).toMatch(/^\/account\/security\/two-factor/);
  });
  it("customers don't need 2FA", () => {
    expect(go("/app", customer)).toBe("allow");
    expect(go("/login/two-factor", customer)).toBe("/app");
  });
});

describe("post-login redirect", () => {
  it("honours a safe next the user may open", () => {
    expect(postLoginPath(customer, { next: "/ship?from=lagos&to=accra" })).toBe("/ship?from=lagos&to=accra");
    expect(postLoginPath(customer, { next: "/app/shipments" })).toBe("/app/shipments");
  });
  it("ignores next the user may not open", () => {
    expect(postLoginPath(customer, { next: "/admin" })).toBe("/app");
  });
  it("sends new customers through phone verification, then onboarding", () => {
    expect(postLoginPath(customer, { phoneVerified: false, onboarded: false })).toBe("/verify-phone");
    expect(postLoginPath(customer, { phoneVerified: true, onboarded: false })).toBe("/onboarding");
    expect(postLoginPath(customer, { phoneVerified: true, onboarded: true })).toBe("/app");
  });
  it("staff go through 2FA first, keeping next", () => {
    expect(postLoginPath(staffAal1, { next: "/admin/staff" })).toBe("/login/two-factor?next=%2Fadmin%2Fstaff");
    expect(postLoginPath(staffNoMfa)).toBe("/account/security/two-factor?required=1");
  });
});

describe("safeNext", () => {
  it.each([
    ["/app", "/app"],
    ["/ship?from=a&to=b", "/ship?from=a&to=b"],
    ["/a/../b", "/b"],
  ])("accepts %s", (input, out) => expect(safeNext(input)).toBe(out));
  it.each([
    "https://evil.example",
    "//evil.example/x",
    "/\\evil.example",
    "javascript:alert(1)",
    "app",
    "",
    null,
    "/x\n",
  ])("rejects %s", (input) => expect(safeNext(input as string | null)).toBeNull());
});

describe("driver and operator gates (A5 rule 9, PART D)", () => {
  const driverOk = user(["customer", "driver"], { approvals: { driver: "approved" } });
  const driverPending = user(["customer"], { approvals: { driver: "submitted" } });
  const driverDraft = user(["customer"], { approvals: { driver: "draft" } });
  const operatorOk = user(["transport_partner_admin"], { approvals: { operator: "approved" } });
  const driverSuspended = user(["customer", "driver"], { approvals: { driver: "suspended" } });

  it("opens the driver portal only after approval", () => {
    expect(decideAccess("/driver", driverOk)).toEqual({ action: "allow" });
    expect(decideAccess("/driver", driverPending)).toEqual({ action: "redirect", to: "/pending-approval" });
    expect(decideAccess("/driver", driverSuspended)).toEqual({ action: "redirect", to: "/pending-approval" });
    expect(homePath(driverDraft)).toBe("/partners/apply/driver");
    expect(homePath(driverOk)).toBe("/driver");
  });
  it("sends approved operators to their portal", () => {
    expect(homePath(operatorOk)).toBe("/operator");
    expect(decideAccess("/operator/fleet", operatorOk)).toEqual({ action: "allow" });
    expect(decideAccess("/operator", driverOk)).toEqual({ action: "redirect", to: "/driver" });
  });
});

describe("session lookup is skipped only where it can't change the decision", () => {
  const skipped = [
    "/",
    "/about",
    "/services",
    "/services/passenger-transport",
    "/ship",
    "/track",
    "/track/JMS-NG-GH-000125",
    "/blog/how-to-pack-a-parcel",
    "/support/shipping/how-to-book-a-shipment",
    "/partners",
    "/partners/riders",
    "/legal/terms",
  ];
  const needed = [
    "/login",
    "/login/two-factor",
    "/signup",
    "/account/security",
    "/onboarding",
    "/pending-approval",
    "/verify-phone",
    "/partners/apply/rider",
    "/partners/apply/operator",
    "/app",
    "/admin/transport",
    "/driver",
    "/api/notifications",
    "/servicesx",
  ];
  const everyone = [
    ANONYMOUS,
    customer,
    riderPending,
    merchantNew,
    staffNoMfa,
    staffAal1,
    staff,
    user(["customer"], { emailConfirmed: false }),
  ];

  it("skips static public pages, and they are allowed for everyone", () => {
    for (const path of skipped) {
      expect(needsSession(path), path).toBe(false);
      for (const ctx of everyone) expect(go(path, ctx), `${path} ${ctx.roles.join()}`).toBe("allow");
    }
  });

  it("still looks up the session for auth, account, application and portal pages", () => {
    for (const path of needed) expect(needsSession(path), path).toBe(true);
  });
});
