import { EnablePush } from "@/components/portal/enable-push";
import { NotificationCentre, type Notice } from "@/components/portal/notification-centre";
import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";

/** The signed-in person's notifications. Every portal's bell opens this at {portal}/notifications. */
export async function NotificationsScreen() {
  const session = await getPortalSession();
  let notices: Notice[] = [];
  let failed = false;
  if (session.kind === "user") {
    const db = await userDb();
    const { data, error } = await db
      .from("notifications")
      .select("id,title,body,href,created_at,read_at")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false })
      .limit(100);
    notices = (data ?? []) as Notice[];
    failed = !!error;
  }
  return (
    <div className="space-y-6">
      {failed ? (
        <p role="alert" className="mx-auto max-w-3xl rounded-2xl bg-gold-100 px-5 py-4 text-sm text-[#6b3f00]">
          Your notifications didn&apos;t load. Refresh the page to try again.
        </p>
      ) : (
        <NotificationCentre initial={notices} />
      )}
      <div className="mx-auto max-w-3xl">
        <EnablePush />
      </div>
    </div>
  );
}
