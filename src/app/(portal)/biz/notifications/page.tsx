import type { Metadata } from "next";

import { NotificationCenterPage } from "@/components/notifications/notification-center-page";

export const metadata: Metadata = { title: "Notifications" };

export default function BusinessNotifications() {
  return <NotificationCenterPage portal="biz" />;
}
