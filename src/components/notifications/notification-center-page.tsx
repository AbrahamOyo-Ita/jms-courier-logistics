import type { PortalId } from "@/lib/auth/roles";
import { getNotificationInbox } from "@/server/notifications/inbox";

import { NotificationCenter } from "./notification-center";

export async function NotificationCenterPage({ portal }: { portal: PortalId }) {
  const inbox = await getNotificationInbox(portal);
  return <NotificationCenter portal={portal} {...inbox} />;
}
