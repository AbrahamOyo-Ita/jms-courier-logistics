import { BarChart3 } from "lucide-react";
import { FinanceShell } from "@/components/admin/finance/finance-shell";
import { ReportsView, type MonthRow } from "@/components/admin/finance/reports-view";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

export const metadata = { title: "Finance reports" };

type Currency = "NGN" | "GHS";

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "finance_officer"]);
  const live = session.kind === "user" && adminConfigured();
  let rows: MonthRow[] = [];
  if (live) {
    const since = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 11, 1)).toISOString();
    const db = adminDb();
    const [payments, charges, refunds, claims] = await Promise.all([
      db.from("payments").select("amount_minor,currency,verified_at").in("status", ["verified", "refunded"]).gte("verified_at", since).limit(50_000),
      db.from("balance_charges").select("amount_minor,currency,paid_at").eq("status", "paid").gte("paid_at", since).limit(50_000),
      db.from("refunds").select("amount_minor,currency,updated_at").eq("status", "completed").gte("updated_at", since).limit(50_000),
      db.from("ledger_transactions").select("id,created_at").eq("kind", "claim_payout").gte("created_at", since).limit(10_000),
    ]);
    if (payments.error || charges.error || refunds.error || claims.error) throw new Error("Unable to load finance reports.");
    const claimEntries = claims.data?.length
      ? (await db.from("ledger_entries").select("transaction_id,amount_minor,account_id").in("transaction_id", claims.data.map((c) => c.id)).gt("amount_minor", 0)).data ?? []
      : [];
    const claimAccounts = claimEntries.length
      ? (await db.from("ledger_accounts").select("id,currency").in("id", [...new Set(claimEntries.map((e) => e.account_id))])).data ?? []
      : [];
    const accountCurrency = new Map(claimAccounts.map((a) => [a.id, a.currency as Currency]));
    const claimDate = new Map((claims.data ?? []).map((c) => [c.id, c.created_at]));

    const table = new Map<string, MonthRow>();
    const bucket = (when: string | null, currency: Currency) => {
      const month = (when ?? "").slice(0, 7);
      const key = `${month}|${currency}`;
      let row = table.get(key);
      if (!row) { row = { month, currency, payments: 0, gross_minor: 0, balance_minor: 0, refunds_minor: 0, net_minor: 0, claims_wallet_minor: 0 }; table.set(key, row); }
      return row;
    };
    for (const p of payments.data ?? []) { const r = bucket(p.verified_at, p.currency); r.payments++; r.gross_minor += Number(p.amount_minor); }
    for (const c of charges.data ?? []) bucket(c.paid_at, c.currency).balance_minor += Number(c.amount_minor);
    for (const f of refunds.data ?? []) bucket(f.updated_at, f.currency).refunds_minor += Number(f.amount_minor);
    for (const e of claimEntries) bucket(claimDate.get(e.transaction_id) ?? null, accountCurrency.get(e.account_id) ?? "NGN").claims_wallet_minor += Number(e.amount_minor);
    rows = [...table.values()].filter((r) => r.month)
      .map((r) => ({ ...r, net_minor: r.gross_minor + r.balance_minor - r.refunds_minor }))
      .sort((a, b) => b.month.localeCompare(a.month) || a.currency.localeCompare(b.currency));
  }
  return (
    <FinanceShell active="/admin/finance/reports" icon={BarChart3} title="Reports" preview={!live}
      description="Money received and returned by month and currency for the last 12 months, ready to export as CSV for accounting.">
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Tax report: VAT and withholding treatment is still to be confirmed by JMS finance [PLACEHOLDER]. Until then these totals are gross amounts including any tax collected; no tax figure is calculated.
      </p>
      <ReportsView rows={rows} />
    </FinanceShell>
  );
}
