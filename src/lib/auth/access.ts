import { PORTALS, ROLE_PORTAL, isStaffRole, portalForPath, type PortalId, type Role } from "./roles";

/**
 * Who may open which page (Phase 2 rule 5). One pure function used by the middleware,
 * the portal layouts and the post-login redirect, so the rules live in one place and
 * are unit-tested. The database enforces the same rules again with RLS.
 */

export const APPROVAL_STATUSES = ["draft", "submitted", "approved", "rejected", "suspended"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];
export type Approvals = Partial<Record<"rider" | "merchant" | "partner" | "driver" | "operator", ApprovalStatus>>;

/** Portals that open only after JMS approves the application (A5 rule 9). */
const GATED: Partial<Record<PortalId, "rider" | "partner" | "driver" | "operator">> = {
  rider: "rider",
  partner: "partner",
  driver: "driver",
  operator: "operator",
};
const APPLY_PATH: Record<"rider" | "partner" | "driver" | "operator", string> = {
  rider: "/partners/apply/rider",
  partner: "/partners/apply/courier",
  driver: "/partners/apply/driver",
  operator: "/partners/apply/operator",
};

export type AccessContext = {
  signedIn: boolean;
  emailConfirmed: boolean;
  roles: Role[];
  approvals: Approvals;
  /** Current authenticator assurance level of the session. */
  aal: "aal1" | "aal2";
  /** The user has a verified TOTP factor (so aal2 is reachable). */
  mfaEnrolled: boolean;
};

export const ANONYMOUS: AccessContext = {
  signedIn: false,
  emailConfirmed: false,
  roles: [],
  approvals: {},
  aal: "aal1",
  mfaEnrolled: false,
};

export type AccessDecision = { action: "allow" } | { action: "redirect"; to: string };

const allow: AccessDecision = { action: "allow" };
const to = (path: string): AccessDecision => ({ action: "redirect", to: path });

/** Pages only for signed-out visitors. Signed-in users are sent home. */
const GUEST_ONLY = ["/login", "/signup", "/forgot-password"];
/** Pages that need a session but sit outside the portals. */
const SIGNED_IN_ONLY = ["/verify-phone", "/onboarding", "/pending-approval", "/account", "/login/two-factor"];
/** Security pages a staff member must reach to enrol or verify 2FA. */
const MFA_SETUP_PATHS = ["/account/security", "/login/two-factor"];
/**
 * What an unverified business can open (Phase 2 rule 2: limited access until approved):
 * the dashboard itself (exact), verification and account settings.
 */
export function bizLimitedAllows(pathname: string): boolean {
  return (
    pathname === "/biz" ||
    ["/biz/verification", "/biz/account"].some((b) => pathname === b || pathname.startsWith(b + "/"))
  );
}

const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(base + "/");
const underAny = (pathname: string, bases: string[]) => bases.some((b) => under(pathname, b));

export function isStaff(ctx: Pick<AccessContext, "roles">): boolean {
  return ctx.roles.some(isStaffRole);
}

/** Staff accounts must use TOTP 2FA (Phase 2 rule 6). */
export function needsMfa(ctx: AccessContext): "enrol" | "verify" | null {
  if (!isStaff(ctx)) return null;
  if (!ctx.mfaEnrolled) return "enrol";
  return ctx.aal === "aal2" ? null : "verify";
}

/** Portals this user can actually work in (approval-aware). Used by the switcher. */
export function accessiblePortals(ctx: AccessContext): PortalId[] {
  const out = new Set<PortalId>();
  for (const role of ctx.roles) {
    const portal = ROLE_PORTAL[role];
    const gate = GATED[portal];
    if (gate && ctx.approvals[gate] !== "approved") continue;
    // Unverified merchants still get their (limited) business portal.
    out.add(portal);
  }
  if (ctx.signedIn && out.size === 0) out.add("app");
  return (["app", "biz", "rider", "partner", "driver", "operator", "admin"] as const).filter((p) => out.has(p));
}

/** Partner applications still in progress or under review (no working portal yet). */
function pendingApplication(ctx: AccessContext): "rider" | "partner" | "driver" | "operator" | null {
  for (const kind of ["operator", "partner", "driver", "rider"] as const) {
    const s = ctx.approvals[kind];
    if (s && s !== "approved") return kind;
  }
  return null;
}

/** Where a signed-in user belongs by default. */
export function homePath(ctx: AccessContext): string {
  const portals = accessiblePortals(ctx);
  for (const p of ["admin", "operator", "partner", "driver", "rider", "biz"] as const)
    if (portals.includes(p)) return PORTALS[p].basePath;
  const pending = pendingApplication(ctx);
  if (pending) {
    const s = ctx.approvals[pending];
    return s === "draft" ? APPLY_PATH[pending] : "/pending-approval";
  }
  return PORTALS.app.basePath;
}

/**
 * Where to go right after signing in: a safe `next` the user may open, otherwise
 * first-run steps, otherwise home.
 */
export function postLoginPath(
  ctx: AccessContext,
  opts: { next?: string | null; phoneVerified?: boolean; onboarded?: boolean } = {},
): string {
  const mfa = needsMfa(ctx);
  const next = safeNext(opts.next);
  if (mfa === "enrol")
    return `/account/security/two-factor?required=1${next ? `&next=${encodeURIComponent(next)}` : ""}`;
  if (mfa === "verify") return `/login/two-factor${next ? `?next=${encodeURIComponent(next)}` : ""}`;
  if (next && decideAccess(next, ctx).action === "allow") return next;
  const home = homePath(ctx);
  const customerOnly = home === PORTALS.app.basePath && !isStaff(ctx);
  if (customerOnly && opts.phoneVerified === false) return "/verify-phone";
  if (customerOnly && opts.onboarded === false) return "/onboarding";
  return home;
}

/**
 * Accepts only same-origin paths ("/x", not "//x", not "/\x", no scheme), so a crafted
 * `?next=` can never send someone to another site after login.
 */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || typeof next !== "string" || next.length > 2048) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (/[\u0000-\u001f]/.test(next)) return null;
  try {
    const url = new URL(next, "https://jms.invalid");
    if (url.origin !== "https://jms.invalid") return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

/**
 * Public marketing pages that never depend on who is asking: decideAccess always allows
 * them and they render statically. The middleware skips the Supabase session lookup for
 * these (a network round trip on every page view and prefetch for signed-in users).
 * Partner applications read the session, so /partners/apply stays out.
 */
const PUBLIC_STATIC = [
  "/about",
  "/services",
  "/business",
  "/blog",
  "/careers",
  "/contact",
  "/faq",
  "/legal",
  "/network",
  "/pricing",
  "/support",
  "/ship",
  "/track",
  "/partners",
];

export function needsSession(pathname: string): boolean {
  if (pathname === "/") return false;
  if (under(pathname, "/partners/apply")) return true;
  return !underAny(pathname, PUBLIC_STATIC);
}

export function decideAccess(pathWithQuery: string, ctx: AccessContext): AccessDecision {
  const pathname = pathWithQuery.split(/[?#]/)[0] || "/";
  const portal = portalForPath(pathname);

  if (!ctx.signedIn) {
    if (portal || underAny(pathname, SIGNED_IN_ONLY)) return to(`/login?next=${encodeURIComponent(pathWithQuery)}`);
    return allow;
  }

  if (!ctx.emailConfirmed) {
    return portal || underAny(pathname, SIGNED_IN_ONLY) ? to("/verify-email") : allow;
  }

  // Signed-in users don't need login or signup pages (two-factor verify is separate).
  if (underAny(pathname, GUEST_ONLY) && !under(pathname, "/login/two-factor")) return to(homePath(ctx));

  const mfa = needsMfa(ctx);
  if (
    mfa &&
    (portal || under(pathname, "/account") || under(pathname, "/onboarding")) &&
    !underAny(pathname, MFA_SETUP_PATHS)
  ) {
    const next = encodeURIComponent(pathWithQuery);
    return to(
      mfa === "enrol" ? `/account/security/two-factor?required=1&next=${next}` : `/login/two-factor?next=${next}`,
    );
  }
  if (under(pathname, "/login/two-factor") && !ctx.mfaEnrolled) return to(homePath(ctx));

  if (!portal) return allow;

  const portals = accessiblePortals(ctx);
  if (portals.includes(portal)) {
    if (portal === "biz" && ctx.approvals.merchant !== "approved" && !bizLimitedAllows(pathname)) {
      return to("/biz/verification");
    }
    return allow;
  }

  // Has the role but is not approved (or never applied): never reach jobs or payouts.
  const gate = GATED[portal];
  if (gate && ctx.approvals[gate]) {
    return to(ctx.approvals[gate] === "draft" ? APPLY_PATH[gate] : "/pending-approval");
  }
  return to(homePath(ctx));
}
