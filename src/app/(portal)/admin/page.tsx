import type { Metadata } from "next";
import { navFor } from "@/lib/auth/navigation";
import { STAFF_ROLES, type Role } from "@/lib/auth/roles";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { OperationsDashboard } from "@/components/admin/operations-dashboard";
import { getDashboardExtras } from "@/server/admin/dashboard-extras";
import { getAdminDashboard, getAdminScope } from "@/server/admin/operations";

export const metadata: Metadata = { title: "Operations dashboard" };

/** Staff who dispatch or reach riders in the field; everyone else sees names without numbers. */
const SEES_RIDER_PHONES: readonly Role[] = [
  "super_admin",
  "country_admin",
  "office_manager",
  "operations_manager",
  "logistics_manager",
  "dispatch_officer",
];

export default async function AdminHome() {
  const session = await requireStaffPage(STAFF_ROLES);
  const roles = session.ctx.roles;
  const scope = await getAdminScope();
  const [data, extras] = await Promise.all([
    getAdminDashboard(scope),
    getDashboardExtras(scope, { showPhones: roles.some((r) => SEES_RIDER_PHONES.includes(r)) }),
  ]);
  return (
    <OperationsDashboard
      data={data}
      extras={extras}
      scope={scope.label}
      name={session.user.name?.split(" ")[0] ?? null}
      preview={!scope.available}
      pages={navFor("admin", roles).map((i) => i.href)}
    />
  );
}
