import { ShieldCheck } from "lucide-react";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { AuditTable, type AuditRow } from "@/components/admin/audit-table";

export default async function Page() {
  const session = await requireStaffPage(["super_admin"]);
  let rows: AuditRow[] = [];
  if (session.kind === "user" && adminConfigured()) {
    const { data, error } = await adminDb().from("audit_log").select("id,created_at,actor_id,action,entity_type,entity_id").order("created_at", { ascending: false }).limit(500);
    if (error) throw new Error("Unable to load audit log.");
    rows = data ?? [];
  }
  return <div className="mx-auto max-w-[1480px] space-y-6"><header className="rounded-[28px] bg-[#071c45] p-7 text-white"><span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]"><ShieldCheck className="size-6"/></span><h2 className="font-display text-3xl font-bold">Audit log</h2><p className="mt-2 text-sm text-[#c2d0ed]">A searchable record of staff actions. The newest 500 events are shown.</p></header><AuditTable rows={rows}/></div>;
}
