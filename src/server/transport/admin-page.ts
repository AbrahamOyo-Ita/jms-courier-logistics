import "server-only";

import { TRANSPORT_STAFF_ROLES, type Role } from "@/lib/auth/roles";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";

export const TRANSPORT_PAGE_ROLES: readonly Role[] = TRANSPORT_STAFF_ROLES;
export const CASE_PAGE_ROLES: readonly Role[] = [...TRANSPORT_STAFF_ROLES, "support_agent"];
export const FINANCE_PAGE_ROLES: readonly Role[] = ["super_admin", "finance_officer"];

/** Gate a transport admin page (404 otherwise); `live` is false in dev preview without Supabase. */
export async function transportStaffPage(roles: readonly Role[]) {
  const session = await requireStaffPage(roles);
  const live = session.kind === "user" && adminConfigured();
  const roleSet = session.ctx.roles;
  const managesMode = (mode: string) =>
    roleSet.some((r) => r === "super_admin" || r === "transport_manager" || r === `${mode}_transport_manager`);
  return { session, live, managesMode, userId: session.user.id };
}
