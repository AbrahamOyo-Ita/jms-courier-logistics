import { NotificationTemplateEditor } from "@/components/admin/notification-template-editor";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminDb } from "@/server/db";

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "country_admin"]);
  const { data } =
    session.kind === "user"
      ? await adminDb().from("notification_templates").select("status,title,body").order("status")
      : { data: [] };
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <p className="text-xs font-bold tracking-widest text-blue-700 dark:text-highlight uppercase">Communication</p>
        <h2 className="mt-1 font-display text-3xl font-bold">Notification templates</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          These messages are used for in-app, push, SMS and email shipment updates. Tracking links are added
          automatically.
        </p>
      </header>
      {data?.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((row) => (
            <NotificationTemplateEditor
              key={row.status}
              status={row.status}
              initialTitle={row.title}
              initialBody={row.body}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-[24px] border bg-card p-8 text-center text-sm text-muted-foreground">
          Templates are unavailable until the Phase 4 database migration is applied.
        </div>
      )}
    </div>
  );
}
