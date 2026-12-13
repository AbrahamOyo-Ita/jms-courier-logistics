import type { Role, PortalId } from "./roles";

/**
 * Portal navigation. `mobileTab: true` items appear in the bottom tab bar (max 5 per
 * portal); everything appears in the desktop sidebar. Admin items are filtered by role.
 * Icons are Lucide names resolved in the client shell so this file stays serialisable.
 */

export type NavIcon =
  | "home"
  | "package-plus"
  | "package"
  | "map-pin"
  | "bell"
  | "user"
  | "wallet"
  | "bar-chart"
  | "users"
  | "code"
  | "upload"
  | "briefcase"
  | "scan"
  | "truck"
  | "route"
  | "receipt"
  | "life-buoy"
  | "shield"
  | "settings"
  | "warehouse"
  | "alert-triangle"
  | "file-text"
  | "badge-check";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
  mobileTab?: boolean;
  /** Admin only: roles that see this item. Omit = all roles in the portal. */
  roles?: Role[];
};

export const PORTAL_NAV: Record<PortalId, NavItem[]> = {
  app: [
    { href: "/app", label: "Home", icon: "home", mobileTab: true },
    { href: "/app/ship/new", label: "Send", icon: "package-plus", mobileTab: true },
    { href: "/app/shipments", label: "Shipments", icon: "package", mobileTab: true },
    { href: "/app/addresses", label: "Addresses", icon: "map-pin" },
    { href: "/app/notifications", label: "Alerts", icon: "bell", mobileTab: true },
    { href: "/app/support", label: "Support", icon: "life-buoy" },
    { href: "/app/settings/notifications", label: "Notification settings", icon: "settings" },
    { href: "/app/account", label: "Account", icon: "user", mobileTab: true },
  ],
  biz: [
    { href: "/biz", label: "Dashboard", icon: "bar-chart", mobileTab: true },
    { href: "/biz/shipments", label: "Shipments", icon: "package", mobileTab: true },
    { href: "/biz/shipments/new", label: "New shipment", icon: "package-plus", mobileTab: true },
    { href: "/biz/bulk", label: "Bulk upload", icon: "upload" },
    { href: "/biz/wallet", label: "Wallet", icon: "wallet", mobileTab: true },
    { href: "/biz/addresses", label: "Address book", icon: "map-pin" },
    { href: "/biz/team", label: "Team", icon: "users" },
    { href: "/biz/developers", label: "Developers", icon: "code" },
    { href: "/biz/settings/notifications", label: "Notification settings", icon: "settings" },
    { href: "/biz/account", label: "Account", icon: "user", mobileTab: true },
  ],
  rider: [
    { href: "/rider", label: "Jobs", icon: "truck", mobileTab: true },
    { href: "/rider/scan", label: "Scan", icon: "scan", mobileTab: true },
    { href: "/rider/earnings", label: "Earnings", icon: "wallet", mobileTab: true },
    { href: "/rider/notifications", label: "Alerts", icon: "bell", mobileTab: true },
    { href: "/rider/settings/notifications", label: "Notification settings", icon: "settings" },
    { href: "/rider/profile", label: "Profile", icon: "user", mobileTab: true },
  ],
  partner: [
    { href: "/partner", label: "Job board", icon: "briefcase", mobileTab: true },
    { href: "/partner/handover", label: "Handover scan", icon: "scan", mobileTab: true },
    { href: "/partner/routes", label: "Routes", icon: "route", mobileTab: true },
    { href: "/partner/team", label: "Team", icon: "users" },
    { href: "/partner/settlements", label: "Settlements", icon: "receipt", mobileTab: true },
    { href: "/partner/settings/notifications", label: "Notification settings", icon: "settings" },
    { href: "/partner/account", label: "Account", icon: "user", mobileTab: true },
  ],
  admin: [
    { href: "/admin", label: "Dashboard", icon: "bar-chart", mobileTab: true },
    { href: "/admin/shipments", label: "Shipments", icon: "package", mobileTab: true },
    {
      href: "/admin/hub",
      label: "Hub operations",
      icon: "warehouse",
      mobileTab: true,
      roles: ["super_admin", "country_admin", "office_manager"],
    },
    {
      href: "/admin/exceptions",
      label: "Exceptions",
      icon: "alert-triangle",
      mobileTab: true,
      roles: ["super_admin", "country_admin", "operations_manager"],
    },
    {
      href: "/admin/routes",
      label: "Routes & rates",
      icon: "route",
      roles: ["super_admin", "country_admin", "operations_manager"],
    },
    {
      href: "/admin/partners",
      label: "Partners & riders",
      icon: "badge-check",
      roles: ["super_admin", "country_admin", "partner_manager"],
    },
    {
      href: "/admin/customers",
      label: "Customers",
      icon: "users",
      roles: ["super_admin", "country_admin", "support_agent", "finance_officer"],
    },
    { href: "/admin/finance", label: "Finance", icon: "wallet", roles: ["super_admin", "finance_officer"] },
    {
      href: "/admin/claims",
      label: "Claims",
      icon: "shield",
      roles: ["super_admin", "support_agent", "finance_officer"],
    },
    {
      href: "/admin/support",
      label: "Support",
      icon: "life-buoy",
      mobileTab: true,
      roles: ["super_admin", "support_agent"],
    },
    { href: "/admin/cms", label: "Content", icon: "file-text", roles: ["super_admin", "country_admin"] },
    { href: "/admin/staff", label: "Staff & roles", icon: "users", roles: ["super_admin"] },
    { href: "/admin/audit", label: "Audit log", icon: "shield", roles: ["super_admin", "country_admin"] },
    { href: "/admin/settings/notifications", label: "Notification settings", icon: "settings" },
    { href: "/admin/settings", label: "System settings", icon: "settings", roles: ["super_admin"] },
  ],
};

/** Items visible to a user with `roles` in `portal`. */
export function navFor(portal: PortalId, roles: readonly Role[]): NavItem[] {
  return PORTAL_NAV[portal].filter((item) => !item.roles || item.roles.some((r) => roles.includes(r)));
}

/** At most 5 bottom tabs (A2/Phase 0 rule). */
export function mobileTabsFor(portal: PortalId, roles: readonly Role[]): NavItem[] {
  return navFor(portal, roles)
    .filter((i) => i.mobileTab)
    .slice(0, 5);
}

/** Longest-prefix match so /biz/shipments/new highlights "New shipment", not "Shipments". */
export function activeHref(pathname: string, items: NavItem[]): string | null {
  let best: string | null = null;
  for (const item of items) {
    const match = pathname === item.href || pathname.startsWith(item.href + "/");
    if (match && (!best || item.href.length > best.length)) best = item.href;
  }
  return best;
}
