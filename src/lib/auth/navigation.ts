import { LABEL_ROLES, TRANSPORT_STAFF_ROLES, type Role, type PortalId } from "./roles";

const TRANSPORT: Role[] = [...TRANSPORT_STAFF_ROLES];

/**
 * Portal navigation. `mobileTab: true` items appear in the bottom tab bar (max 5 per
 * portal); everything appears in the desktop sidebar. Admin items are filtered by role.
 * Icons are Lucide names resolved in the client shell so this file stays serialisable.
 */

export type NavIcon =
  | "home"
  | "globe"
  | "shopping-bag"
  | "id-card"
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
  | "badge-check"
  | "list-checks"
  | "bus"
  | "ticket"
  | "star"
  | "siren"
  | "gauge";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
  mobileTab?: boolean;
  /** The portal's main action: the raised centre button of the mobile tab bar. */
  fab?: boolean;
  /** Admin only: roles that see this item. Omit = all roles in the portal. */
  roles?: Role[];
};

export const PORTAL_NAV: Record<PortalId, NavItem[]> = {
  app: [
    { href: "/app", label: "Home", icon: "home", mobileTab: true },
    { href: "/app/ship/new", label: "Send", icon: "package-plus", mobileTab: true, fab: true },
    { href: "/app/shipments", label: "Shipments", icon: "package", mobileTab: true },
    { href: "/app/ride", label: "Book a ride", icon: "bus" },
    { href: "/app/trips", label: "My trips", icon: "ticket" },
    { href: "/app/buy-and-ship", label: "Buy & Ship", icon: "shopping-bag" },
    { href: "/app/wallet", label: "Wallet", icon: "wallet" },
    { href: "/app/addresses", label: "Addresses", icon: "map-pin" },
    { href: "/app/claims", label: "Claims", icon: "shield" },
    { href: "/app/notifications", label: "Alerts", icon: "bell", mobileTab: true },
    { href: "/app/support", label: "Support", icon: "life-buoy" },
    { href: "/app/account", label: "Account", icon: "user", mobileTab: true },
  ],
  biz: [
    { href: "/biz", label: "Dashboard", icon: "bar-chart", mobileTab: true },
    { href: "/biz/shipments", label: "Shipments", icon: "package", mobileTab: true },
    { href: "/biz/shipments/new", label: "New shipment", icon: "package-plus", mobileTab: true, fab: true },
    { href: "/biz/bulk", label: "Bulk upload", icon: "upload" },
    { href: "/biz/wallet", label: "Wallet", icon: "wallet", mobileTab: true },
    { href: "/biz/analytics", label: "Analytics", icon: "bar-chart" },
    { href: "/biz/addresses", label: "Address book", icon: "map-pin" },
    { href: "/biz/team", label: "Team", icon: "users" },
    { href: "/biz/claims", label: "Claims", icon: "shield" },
    { href: "/biz/support", label: "Support", icon: "life-buoy" },
    { href: "/biz/developers", label: "Developers", icon: "code" },
    { href: "/biz/account", label: "Account", icon: "user", mobileTab: true },
  ],
  rider: [
    { href: "/rider", label: "Jobs", icon: "truck", mobileTab: true },
    { href: "/rider/scan", label: "Scan", icon: "scan", mobileTab: true, fab: true },
    { href: "/rider/earnings", label: "Earnings", icon: "wallet", mobileTab: true },
    { href: "/rider/notifications", label: "Alerts", icon: "bell", mobileTab: true },
    { href: "/rider/profile", label: "Profile", icon: "user", mobileTab: true },
  ],
  partner: [
    { href: "/partner", label: "Job board", icon: "briefcase", mobileTab: true },
    { href: "/partner/handover", label: "Handover scan", icon: "scan", mobileTab: true, fab: true },
    { href: "/partner/routes", label: "Routes", icon: "route", mobileTab: true },
    { href: "/partner/team", label: "Team", icon: "users" },
    { href: "/partner/settlements", label: "Settlements", icon: "receipt", mobileTab: true },
    { href: "/partner/account", label: "Account", icon: "user", mobileTab: true },
  ],
  driver: [
    { href: "/driver", label: "Trips", icon: "bus", mobileTab: true },
    { href: "/driver/scan", label: "Board", icon: "scan", mobileTab: true, fab: true },
    { href: "/driver/profile", label: "Profile", icon: "user", mobileTab: true },
  ],
  operator: [
    { href: "/operator", label: "Dashboard", icon: "bar-chart", mobileTab: true },
    { href: "/operator/trips", label: "Trips", icon: "bus", mobileTab: true, fab: true },
    { href: "/operator/fleet", label: "Fleet", icon: "truck", mobileTab: true },
    { href: "/operator/drivers", label: "Drivers", icon: "users", mobileTab: true },
    { href: "/operator/fares", label: "Fares", icon: "receipt" },
    { href: "/operator/cases", label: "Cases", icon: "siren" },
    { href: "/operator/settlements", label: "Settlements", icon: "wallet" },
    { href: "/operator/company", label: "Company & documents", icon: "file-text" },
  ],
  admin: [
    { href: "/admin", label: "Dashboard", icon: "bar-chart", mobileTab: true },
    {
      href: "/admin/shipments",
      label: "Shipments",
      icon: "package",
      mobileTab: true,
      roles: [
        "super_admin",
        "country_admin",
        "office_manager",
        "operations_manager",
        "finance_officer",
        "support_agent",
        "partner_manager",
        "logistics_manager",
        "dispatch_officer",
      ],
    },
    {
      href: "/admin/hub",
      label: "Hub operations",
      icon: "warehouse",
      mobileTab: true,
      fab: true,
      roles: ["super_admin", "country_admin", "office_manager", "logistics_manager", "dispatch_officer"],
    },
    { href: "/admin/labels", label: "Shipping tickets", icon: "ticket", roles: [...LABEL_ROLES] },
    {
      href: "/admin/exceptions",
      label: "Exceptions",
      icon: "alert-triangle",
      mobileTab: true,
      roles: ["super_admin", "country_admin", "operations_manager", "logistics_manager", "dispatch_officer"],
    },
    {
      href: "/admin/routes",
      label: "Routes & rates",
      icon: "route",
      roles: ["super_admin", "country_admin", "operations_manager", "logistics_manager"],
    },
    {
      href: "/admin/pricing",
      label: "Prices on the site",
      icon: "receipt",
      roles: ["super_admin", "country_admin", "operations_manager"],
    },
    {
      href: "/admin/live-map",
      label: "Live map",
      icon: "globe",
      roles: ["super_admin", "country_admin"],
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
      href: "/admin/buy-and-ship",
      label: "Buy & Ship",
      icon: "shopping-bag",
      roles: ["super_admin", "country_admin", "operations_manager"],
    },
    {
      href: "/admin/customers/identity",
      label: "Identity checks",
      icon: "id-card",
      roles: ["super_admin", "country_admin", "support_agent"],
    },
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
    {
      href: "/admin/transport",
      label: "Transport",
      icon: "bus",
      mobileTab: true,
      roles: [...TRANSPORT, "finance_officer", "support_agent"],
    },
    { href: "/admin/transport/services", label: "Services & compliance", icon: "list-checks", roles: TRANSPORT },
    { href: "/admin/transport/approvals", label: "Operators & drivers", icon: "badge-check", roles: TRANSPORT },
    { href: "/admin/transport/network", label: "Terminals, routes & fares", icon: "route", roles: TRANSPORT },
    {
      href: "/admin/transport/commercial",
      label: "Agreements & policies",
      icon: "file-text",
      roles: [...TRANSPORT, "finance_officer"],
    },
    { href: "/admin/transport/trips", label: "Trips", icon: "ticket", roles: [...TRANSPORT, "support_agent"] },
    {
      href: "/admin/transport/cases",
      label: "Complaints & incidents",
      icon: "siren",
      roles: [...TRANSPORT, "support_agent"],
    },
    { href: "/admin/transport/performance", label: "Driver performance", icon: "gauge", roles: TRANSPORT },
    { href: "/admin/transport/ratings", label: "Reviews", icon: "star", roles: [...TRANSPORT, "support_agent"] },
    {
      href: "/admin/transport/finance",
      label: "Transport finance",
      icon: "wallet",
      roles: ["super_admin", "finance_officer"],
    },
    { href: "/admin/cms", label: "Website content", icon: "file-text", roles: ["super_admin", "country_admin"] },
    { href: "/admin/careers", label: "Careers", icon: "briefcase", roles: ["super_admin", "country_admin"] },
    {
      href: "/admin/placeholders",
      label: "Placeholders",
      icon: "list-checks",
      roles: ["super_admin", "country_admin"],
    },
    {
      href: "/admin/notification-templates",
      label: "Notifications",
      icon: "bell",
      roles: ["super_admin", "country_admin"],
    },
    { href: "/admin/staff", label: "Staff & roles", icon: "users", roles: ["super_admin"] },
    { href: "/admin/audit", label: "Audit log", icon: "shield", roles: ["super_admin"] },
    { href: "/admin/settings", label: "Settings", icon: "settings", roles: ["super_admin"] },
    // Staff have no portal account page: password, 2FA and sessions live at /account/security.
    { href: "/account/security", label: "Security", icon: "shield" },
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

/**
 * The mobile tab bar: up to two tabs either side of a raised centre action. The centre
 * is the item marked `fab` (or, if the user can't see it, the middle tab).
 */
export function mobileTabBar(
  portal: PortalId,
  roles: readonly Role[],
): { left: NavItem[]; fab: NavItem | null; right: NavItem[] } {
  const tabs = navFor(portal, roles).filter((i) => i.mobileTab);
  if (!tabs.length) return { left: [], fab: null, right: [] };
  const fabIndex = tabs.findIndex((i) => i.fab);
  if (fabIndex < 0 && tabs.length < 3) return { left: tabs, fab: null, right: [] };
  const fab = tabs[fabIndex >= 0 ? fabIndex : Math.floor((Math.min(tabs.length, 5) - 1) / 2)]!;
  const rest = tabs.filter((i) => i !== fab).slice(0, 4);
  const half = Math.ceil(rest.length / 2);
  return { left: rest.slice(0, half), fab, right: rest.slice(half) };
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
