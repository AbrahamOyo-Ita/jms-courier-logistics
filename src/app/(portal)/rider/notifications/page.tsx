import { EnablePush } from "@/components/portal/enable-push";
import { NotificationCentre, type Notice } from "@/components/portal/notification-centre";
import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";

export default async function Page() {
  const session = await getPortalSession();
  let notices: Notice[] = [];
  if (session.kind === "user") {
    const { data } = await (
      await userDb()
    )
      .from("notifications")
      .select("id,title,body,href,created_at,read_at")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false })
      .limit(100);
    notices = (data ?? []) as Notice[];
  }
  return (
    <div className="space-y-6">
      <NotificationCentre initial={notices} />
      <div className="mx-auto max-w-3xl">
        <EnablePush />
      </div>
    </div>
  );
}
