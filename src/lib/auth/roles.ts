/**
 * Roles and portals (CLAUDE.md §A7, §A8). One person can hold several roles; each
 * role belongs to exactly one portal. Users with roles in several portals get a
 * portal switcher. Enforcement (middleware + RLS) arrives in Phase 2.
 */

export const ROLES = [
  "customer",
  "merchant_owner",
  "merchant_staff",
  "rider",
  "partner_admin",
  "partner_staff",
  "super_admin",
  "country_admin",
  "office_manager",
  "operations_manager",
  "finance_officer",
  "support_agent",
  "partner_manager",
] as const;

export type Role = (typeof ROLES)[number];

export const STAFF_ROLES = [
  "super_admin",
  "country_admin",
  "office_manager",
  "operations_manager",
  "finance_officer",
  "support_agent",
  "partner_manager",
] as const satisfies readonly Role[];

export type StaffRole = (typeof STAFF_ROLES)[number];

export type PortalId = "app" | "biz" | "rider" | "partner" | "admin";

export const PORTALS: Record<PortalId, { id: PortalId; label: string; basePath: `/${PortalId}`; description: string }> =
  {
    app: { id: "app", label: "Customer", basePath: "/app", description: "Send and track your parcels" },
    biz: { id: "biz", label: "Business", basePath: "/biz", description: "Shipping for your business" },
    rider: { id: "rider", label: "Rider", basePath: "/rider", description: "Your delivery jobs and earnings" },
    partner: {
      id: "partner",
      label: "Partner company",
      basePath: "/partner",
      description: "Trunk jobs, handovers and settlements",
    },
    admin: { id: "admin", label: "JMS Admin", basePath: "/admin", description: "Operations, finance and support" },
  };

export const ROLE_PORTAL: Record<Role, PortalId> = {
  customer: "app",
  merchant_owner: "biz",
  merchant_staff: "biz",
  rider: "rider",
  partner_admin: "partner",
  partner_staff: "partner",
  super_admin: "admin",
  country_admin: "admin",
  office_manager: "admin",
  operations_manager: "admin",
  finance_officer: "admin",
  support_agent: "admin",
  partner_manager: "admin",
};

/** Order of preference for the post-login home portal. */
const HOME_PRIORITY: PortalId[] = ["admin", "partner", "rider", "biz", "app"];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function isStaffRole(role: Role): role is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(role);
}

/** Distinct portals a user can open, in switcher order. */
export function portalsForRoles(roles: readonly Role[]): PortalId[] {
  const set = new Set(roles.map((r) => ROLE_PORTAL[r]));
  return HOME_PRIORITY.filter((p) => set.has(p)).reverse();
}

/** Where to send a user after login. Customers are the fallback. */
export function homePortal(roles: readonly Role[]): PortalId {
  const set = new Set(roles.map((r) => ROLE_PORTAL[r]));
  return HOME_PRIORITY.find((p) => set.has(p)) ?? "app";
}

export function portalForPath(pathname: string): PortalId | null {
  const seg = pathname.split("/")[1];
  return seg && seg in PORTALS ? (seg as PortalId) : null;
}
