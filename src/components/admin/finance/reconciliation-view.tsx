"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, Upload } from "lucide-react";
import { ISSUE_LABEL, type ReconcileIssue } from "@/lib/finance/reconcile";
import { downloadCsv, toCsv } from "@/lib/csv";
import { runReconciliation } from "@/server/actions/admin-finance";
import { SelectField } from "@/components/ui/form-fields";

export type RunRow = {
  id: string; provider: string; file_name: string; period_from: string | null; period_to: string | null;
  row_count: number; matched: number; mismatched: number; missing_in_jms: number; missing_in_provider: number;
  created_at: string; issues: ReconcileIssue[]; ignored: number; parseErrors: string[];
};

const money = (minor: number, currency: string) => `${currency} ${(minor / 100).toLocaleString("en-GB", { minimumFractionDigits: 2 })}`;

function describe(i: ReconcileIssue) {
  switch (i.kind) {
    case "amount_mismatch": return `Provider ${money(i.providerMinor, i.currency)} · JMS ${money(i.jmsMinor, i.currency)}`;
    case "currency_mismatch": return `Provider ${i.providerCurrency} · JMS ${i.jmsCurrency}`;
    default: return money(i.amountMinor, i.currency);
  }
}

export function ReconciliationView({ runs }: { runs: RunRow[] }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = React.useState<string | null>(runs[0]?.id ?? null);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,360px)_1fr]">
      <section className="h-fit rounded-[24px] border bg-card p-5 sm:p-6">
        <span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><Upload className="size-5" /></span>
        <h3 className="mt-3 font-display text-lg font-bold">Upload a provider export</h3>
        <p className="mt-1 text-sm text-muted-foreground">Download the transactions CSV from the Paystack or Flutterwave dashboard for a period, then upload it here. Nothing in JMS is changed; you get a list of differences to review.</p>
        <form className="mt-4 space-y-3" action={(form) => start(async () => {
          setMessage(null);
          const r = await runReconciliation(form);
          setMessage({ ok: r.ok, text: r.message });
          if (r.ok) { router.refresh(); if (r.runId) setOpen(r.runId); }
        })}>
          <label className="block text-sm font-medium">Provider
            <SelectField name="provider" className="mt-1 h-11 w-full rounded-xl border bg-background px-3"><option value="paystack">Paystack (NGN)</option><option value="flutterwave">Flutterwave (GHS)</option></SelectField></label>
          <label className="block text-sm font-medium">CSV export (up to 5 MB)
            <input name="file" type="file" accept=".csv,text/csv" required className="mt-1 block w-full rounded-xl border bg-background p-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-blue-700" /></label>
          <button disabled={pending} className="h-11 w-full rounded-xl bg-blue-700 text-sm font-bold text-white disabled:opacity-50">{pending ? "Comparing…" : "Run reconciliation"}</button>
        </form>
        {message && <p role="status" className={`mt-3 rounded-xl px-3 py-2 text-sm ${message.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>{message.text}</p>}
        <p className="mt-4 text-xs text-muted-foreground">Expected columns: reference (or tx_ref), amount, currency and status; a date column sets the period. Rows from other businesses on the same account are ignored.</p>
      </section>

      <section className="space-y-3">
        {runs.length === 0 && <div className="rounded-[24px] border bg-card p-10 text-center text-sm text-muted-foreground"><FileSpreadsheet className="mx-auto mb-3 size-8 text-slate-400" />No reconciliation runs yet.</div>}
        {runs.map((run) => {
          const issues = run.mismatched + run.missing_in_jms + run.missing_in_provider;
          const expanded = open === run.id;
          return (
            <article key={run.id} className="rounded-[24px] border bg-card">
              <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : run.id)} className="flex w-full flex-wrap items-center gap-3 p-5 text-left">
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${issues ? "bg-amber-50 text-amber-900" : "bg-green-50 text-green-800"}`}>{issues ? `${issues} to review` : "All matched"}</span>
                <span className="font-semibold capitalize">{run.provider}</span>
                <span className="truncate text-sm text-muted-foreground">{run.file_name}</span>
                <span className="ml-auto text-xs text-muted-foreground">{run.period_from ? `${run.period_from} → ${run.period_to}` : "No dates"} · run {new Date(run.created_at).toLocaleString("en-GB")}</span>
              </button>
              {expanded && (
                <div className="border-t p-5">
                  <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
                    {[["Rows", run.row_count], ["Matched", run.matched], ["Differences", run.mismatched], ["Not in JMS", run.missing_in_jms], ["Not in export", run.missing_in_provider]].map(([k, v]) => (
                      <div key={k as string} className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-display text-xl font-bold tabular-nums">{v}</dd></div>))}
                  </dl>
                  {run.issues.length > 0 && <>
                    <div className="mt-4 flex justify-end">
                      <button type="button" onClick={() => downloadCsv(`reconciliation-${run.provider}-${run.created_at.slice(0, 10)}.csv`, toCsv(
                        ["Issue", "Reference", "Line", "Detail"], run.issues.map((i) => [ISSUE_LABEL[i.kind], i.reference, "line" in i ? i.line : "", describe(i)])))}
                        className="h-9 rounded-lg border px-3 text-xs font-bold">Export issues CSV</button>
                    </div>
                    <div className="mt-2 overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="text-xs text-muted-foreground uppercase"><tr><th className="py-2 pr-4">Issue</th><th className="py-2 pr-4">Reference</th><th className="py-2 pr-4">Line</th><th className="py-2">Detail</th></tr></thead>
                        <tbody className="divide-y">{run.issues.slice(0, 200).map((i, n) => (
                          <tr key={n}><td className="py-2 pr-4 font-medium">{ISSUE_LABEL[i.kind]}</td><td className="py-2 pr-4 font-mono text-[11px]">{i.reference}</td>
                            <td className="py-2 pr-4 text-xs">{"line" in i ? i.line : "—"}</td><td className="py-2 font-mono text-xs">{describe(i)}</td></tr>))}</tbody>
                      </table>
                      {run.issues.length > 200 && <p className="mt-2 text-xs text-muted-foreground">Showing 200 of {run.issues.length}. Export the CSV for all.</p>}
                    </div>
                  </>}
                  {run.parseErrors.length > 0 && <p className="mt-3 text-xs text-amber-800">{run.parseErrors.length} unreadable line(s): {run.parseErrors.slice(0, 3).join(" ")}</p>}
                </div>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
