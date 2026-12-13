import type { Metadata } from "next";

import { NotificationSettingsPage } from "@/components/notifications/settings-page";

export const metadata: Metadata = { title: "Notification preferences" };

export default function PartnerNotificationSettings() {
  return <NotificationSettingsPage portal="partner" />;
}
