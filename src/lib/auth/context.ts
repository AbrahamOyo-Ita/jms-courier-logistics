import { APPROVAL_STATUSES, type AccessContext, type ApprovalStatus, type Approvals } from "./access";
import { isRole, type Role } from "./roles";

/**
 * Builds the access context from a Supabase user. Roles and approvals come from
 * `app_metadata`, which only the service role and our database triggers can write
 * (see supabase/migrations/20261214000000_auth_roles.sql). `user_metadata` is
 * user-editable and is never used for authorisation.
 */
export type SupabaseLikeUser = {
  email_confirmed_at?: string | null;
  app_metadata?: Record<string, unknown> | null;
  factors?: { status: string; factor_type: string }[] | null;
};

function isApproval(v: unknown): v is ApprovalStatus {
  return typeof v === "string" && (APPROVAL_STATUSES as readonly string[]).includes(v);
}

export function rolesFromMetadata(app: Record<string, unknown> | null | undefined): Role[] {
  const raw = app?.roles;
  return Array.isArray(raw) ? [...new Set(raw.filter(isRole))] : [];
}

export function approvalsFromMetadata(app: Record<string, unknown> | null | undefined): Approvals {
  const raw = app?.approvals;
  if (!raw || typeof raw !== "object") return {};
  const out: Approvals = {};
  for (const key of ["rider", "merchant", "partner", "driver", "operator"] as const) {
    const v = (raw as Record<string, unknown>)[key];
    if (isApproval(v)) out[key] = v;
  }
  return out;
}

export function contextFromUser(user: SupabaseLikeUser, aal: string | null | undefined): AccessContext {
  const roles = rolesFromMetadata(user.app_metadata);
  return {
    signedIn: true,
    emailConfirmed: Boolean(user.email_confirmed_at),
    // A signed-in user with no assigned role is a customer.
    roles: roles.length ? roles : ["customer"],
    approvals: approvalsFromMetadata(user.app_metadata),
    aal: aal === "aal2" ? "aal2" : "aal1",
    mfaEnrolled: (user.factors ?? []).some((f) => f.factor_type === "totp" && f.status === "verified"),
  };
}
