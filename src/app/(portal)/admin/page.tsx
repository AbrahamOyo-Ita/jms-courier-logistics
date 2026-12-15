import type { Metadata } from "next";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { OperationsDashboard } from "@/components/admin/operations-dashboard";
import { getAdminDashboard, getAdminScope } from "@/server/admin/operations";

export const metadata: Metadata = { title: "Operations dashboard" };

export default async function AdminHome() {
  await requireStaffPage(STAFF_ROLES);
  const scope = await getAdminScope();
  const data = await getAdminDashboard(scope);
  return <OperationsDashboard data={data} scope={scope.label} preview={!scope.available} />;
}
