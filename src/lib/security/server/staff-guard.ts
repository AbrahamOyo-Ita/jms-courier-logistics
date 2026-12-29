import "server-only";

import { notFound } from "next/navigation";

import { needsMfa } from "@/lib/auth/access";
import type { Role } from "@/lib/auth/roles";
import type { AuthActionResult } from "@/lib/auth/schemas";
import { AUTH_UNAVAILABLE, adminConfigured } from "@/server/auth/availability";
import { getPortalSession, type PortalSession } from "@/server/auth/session";
import { adminDb } from "@/server/db";

/**
 * Server-side re-checks for staff screens and actions. The middleware and portal layout
 * already gate /admin; these check the specific role again (and, for actions, against
 * the `user_roles` table, not just the session claims) and fail closed.
 */

export type StaffActor = {
  id: string;
  roles: Role[];
  /** Rows from user_roles, with country/office scope. */
  scopes: { id: string; role: Role; country_code: string | null; office_id: string | null }[];
};

/** Pages: 404 unless the session holds one of `allowed`. Works in dev preview too. */
export async function requireStaffPage(
  allowed: readonly Role[],
): Promise<PortalSession & { kind: "user" | "dev-preview" }> {
  const session = await getPortalSession();
  if (session.kind === "anonymous") notFound();
  if (!session.ctx.roles.some((r) => allowed.includes(r)) || needsMfa(session.ctx)) notFound();
  return session;
}

const FORBIDDEN: AuthActionResult = {
  status: "error",
  code: "forbidden",
  message: "You don't have access to do that.",
};

/** Actions: returns the actor, or a result to send back. Never trusts the client. */
export async function requireStaffActor(
  allowed: readonly Role[],
): Promise<{ ok: true; actor: StaffActor } | { ok: false; result: AuthActionResult }> {
  if (!adminConfigured()) return { ok: false, result: AUTH_UNAVAILABLE };
  const session = await getPortalSession();
  if (session.kind !== "user") return { ok: false, result: FORBIDDEN };
  if (needsMfa(session.ctx)) {
    return {
      ok: false,
      result: { status: "error", code: "mfa_required", message: "Verify with two-factor authentication first." },
    };
  }
  if (!session.ctx.roles.some((r) => allowed.includes(r))) return { ok: false, result: FORBIDDEN };

  // Claims can lag a role removal by one token refresh: confirm against the table.
  const { data, error } = await adminDb()
    .from("user_roles")
    .select("id, role, country_code, office_id")
    .eq("user_id", session.user.id);
  if (error) {
    console.error(JSON.stringify({ level: "error", msg: "staff_guard_roles_failed", code: error.code }));
    return { ok: false, result: { status: "error", message: "We couldn't check your access. Please try again." } };
  }
  const scopes = (data ?? []) as StaffActor["scopes"];
  const roles = [...new Set(scopes.map((s) => s.role))];
  if (!roles.some((r) => allowed.includes(r))) return { ok: false, result: FORBIDDEN };
  return { ok: true, actor: { id: session.user.id, roles, scopes } };
}
