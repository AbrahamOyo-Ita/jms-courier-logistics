import type { Metadata } from "next";

import { NotificationsScreen } from "@/components/portal/notifications-screen";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireStaffPage } from "@/lib/security/server/staff-guard";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  await requireStaffPage(STAFF_ROLES);
  return <NotificationsScreen />;
}
