import type { Metadata } from "next";

import { NotificationSettingsPage } from "@/components/notifications/settings-page";

export const metadata: Metadata = { title: "Notification preferences" };

export default function RiderNotificationSettings() {
  return <NotificationSettingsPage portal="rider" />;
}
