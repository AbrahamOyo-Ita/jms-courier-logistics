import { describe, expect, it } from "vitest";

import { ROLES, homePortal, isRole, isStaffRole, portalForPath, portalsForRoles } from "./roles";
import { PORTAL_NAV, activeHref, mobileTabBar, mobileTabsFor, navFor } from "./navigation";

describe("roles → portals", () => {
  it("sends each role to the right home portal", () => {
    expect(homePortal(["customer"])).toBe("app");
    expect(homePortal(["merchant_owner"])).toBe("biz");
    expect(homePortal(["merchant_staff"])).toBe("biz");
    expect(homePortal(["rider"])).toBe("rider");
    expect(homePortal(["partner_admin"])).toBe("partner");
    expect(homePortal(["finance_officer"])).toBe("admin");
    expect(homePortal([])).toBe("app");
  });
  it("multi-role users get every portal they can open", () => {
    expect(portalsForRoles(["customer", "rider"])).toEqual(["app", "rider"]);
    expect(portalsForRoles(["support_agent", "finance_officer", "customer"])).toEqual(["app", "admin"]);
    expect(homePortal(["customer", "rider"])).toBe("rider");
  });
  it("validates role strings and staff roles", () => {
    expect(isRole("super_admin")).toBe(true);
    expect(isRole("god_mode")).toBe(false);
    expect(isStaffRole("office_manager")).toBe(true);
    expect(isStaffRole("rider")).toBe(false);
    expect(ROLES).toHaveLength(22);
  });
  it("maps paths to portals", () => {
    expect(portalForPath("/biz/shipments")).toBe("biz");
    expect(portalForPath("/about")).toBeNull();
  });
});

describe("navigation", () => {
  it("never has more than 5 bottom tabs for any portal/role", () => {
    for (const portal of Object.keys(PORTAL_NAV) as (keyof typeof PORTAL_NAV)[]) {
      expect(mobileTabsFor(portal, [...ROLES]).length).toBeLessThanOrEqual(5);
    }
  });
  it("puts each portal's main action in the centre of the tab bar", () => {
    expect(mobileTabBar("app", ["customer"]).fab?.href).toBe("/app/ship/new");
    expect(mobileTabBar("biz", ["merchant_owner"]).fab?.href).toBe("/biz/shipments/new");
    expect(mobileTabBar("rider", ["rider"]).fab?.href).toBe("/rider/scan");
    expect(mobileTabBar("partner", ["partner_admin"]).fab?.href).toBe("/partner/handover");
    expect(mobileTabBar("admin", ["super_admin"]).fab?.href).toBe("/admin/hub");
    const app = mobileTabBar("app", ["customer"]);
    expect([app.left.length, app.right.length]).toEqual([2, 2]);
    // Too few tabs for a centre button: plain tabs only.
    expect(mobileTabBar("admin", ["transport_manager"]).fab).toBeNull();
  });
  it("filters admin menus by role", () => {
    const finance = navFor("admin", ["finance_officer"]).map((i) => i.href);
    expect(finance).toContain("/admin/finance");
    expect(finance).not.toContain("/admin/staff");
    expect(finance).not.toContain("/admin/hub");
    const office = navFor("admin", ["office_manager"]).map((i) => i.href);
    expect(office).toContain("/admin/hub");
    expect(office).not.toContain("/admin/finance");
  });
  it("highlights the longest matching item", () => {
    const items = navFor("biz", ["merchant_owner"]);
    expect(activeHref("/biz/shipments/new", items)).toBe("/biz/shipments/new");
    expect(activeHref("/biz/shipments/JMS-NG-NG-000001", items)).toBe("/biz/shipments");
    expect(activeHref("/biz", items)).toBe("/biz");
    expect(activeHref("/bizarre", items)).toBeNull();
  });
});

describe("transport portals (PART D)", () => {
  it("routes drivers and operators to their own portals", () => {
    expect(mobileTabBar("driver", ["driver"]).fab?.href).toBe("/driver/scan");
    expect(mobileTabBar("operator", ["transport_partner_admin"]).fab?.href).toBe("/operator/trips");
    expect(portalForPath("/driver/trips/x")).toBe("driver");
    expect(portalForPath("/operator")).toBe("operator");
  });
  it("shows transport admin screens to transport roles only", () => {
    const road = navFor("admin", ["road_transport_manager"]).map((i) => i.href);
    expect(road).toContain("/admin/transport/services");
    expect(road).not.toContain("/admin/hub");
    const finance = navFor("admin", ["finance_officer"]).map((i) => i.href);
    expect(finance).toContain("/admin/transport/finance");
    expect(finance).not.toContain("/admin/transport/services");
    const dispatch = navFor("admin", ["dispatch_officer"]).map((i) => i.href);
    expect(dispatch).toContain("/admin/hub");
    expect(dispatch).not.toContain("/admin/transport");
  });
});
