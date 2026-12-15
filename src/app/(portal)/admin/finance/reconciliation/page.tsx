import { Scale } from "lucide-react";
import { FinanceShell } from "@/components/admin/finance/finance-shell";
import { ReconciliationView, type RunRow } from "@/components/admin/finance/reconciliation-view";
import type { ReconcileIssue } from "@/lib/finance/reconcile";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

export const metadata = { title: "Reconciliation" };

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "finance_officer"]);
  const live = session.kind === "user" && adminConfigured();
  let runs: RunRow[] = [];
  if (live) {
    const { data, error } = await adminDb().from("reconciliation_runs")
      .select("id,provider,file_name,period_from,period_to,row_count,matched,mismatched,missing_in_jms,missing_in_provider,results,created_at")
      .order("created_at", { ascending: false }).limit(30);
    if (error) throw new Error("Unable to load reconciliation runs.");
    runs = (data ?? []).map(({ results, ...run }) => {
      const r = (results ?? {}) as { issues?: ReconcileIssue[]; ignored?: number; parseErrors?: string[] };
      return { ...run, issues: r.issues ?? [], ignored: r.ignored ?? 0, parseErrors: r.parseErrors ?? [] };
    });
  }
  return (
    <FinanceShell active="/admin/finance/reconciliation" icon={Scale} title="Reconciliation" preview={!live}
      description="Compare what Paystack and Flutterwave say was paid with what JMS recorded: amount and currency differences, payments the provider took that JMS never confirmed, and JMS payments missing from the export.">
      <ReconciliationView runs={runs} />
    </FinanceShell>
  );
}
