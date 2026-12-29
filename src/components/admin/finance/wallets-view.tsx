"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { formatMoney } from "@/lib/pricing/engine";
import { adjustWallet } from "@/server/actions/admin-finance";
import { SelectField } from "@/components/ui/form-fields";

type Currency = "NGN" | "GHS";
export type WalletRow = { wallet_id: string; owner: string; owner_kind: "Customer" | "Business"; currency: Currency; balance_minor: number };
export type LedgerRow = { id: string; reference: string; kind: string; created_at: string; lines: { account: string; amount_minor: number; currency: Currency }[] };

const walletColumns: DataTableColumn<WalletRow>[] = [
  { accessorKey: "owner", header: "Owner", meta: { label: "Owner" }, cell: ({ row }) => <span className="font-medium">{row.original.owner}</span> },
  { accessorKey: "owner_kind", header: "Type", meta: { label: "Type" } },
  { accessorKey: "currency", header: "Currency", meta: { label: "Currency" } },
  { accessorKey: "balance_minor", header: "Balance", meta: { label: "Balance", csv: (r) => r.balance_minor, align: "right" },
    cell: ({ row }) => <span className="font-mono text-sm font-semibold">{formatMoney(row.original.balance_minor, row.original.currency)}</span> },
];

const ledgerColumns: DataTableColumn<LedgerRow>[] = [
  { accessorKey: "created_at", header: "When", meta: { label: "When" }, cell: ({ row }) => <span className="whitespace-nowrap text-xs">{new Date(row.original.created_at).toLocaleString("en-GB")}</span> },
  { accessorKey: "kind", header: "Kind", meta: { label: "Kind" }, cell: ({ row }) => <span className="text-xs font-semibold capitalize">{row.original.kind.replaceAll("_", " ")}</span> },
  { accessorKey: "reference", header: "Reference", meta: { label: "Reference" }, cell: ({ row }) => <span className="font-mono text-[11px]">{row.original.reference}</span> },
  { id: "lines", header: "Entries (debit − / credit +)", meta: { label: "Entries", csv: (r) => r.lines.map((l) => `${l.account} ${l.amount_minor}`).join("; ") },
    cell: ({ row }) => <ul className="space-y-0.5 text-xs">{row.original.lines.map((l, i) => (
      <li key={i} className="flex justify-between gap-4"><span className="text-muted-foreground">{l.account}</span>
        <span className={`font-mono font-semibold ${l.amount_minor < 0 ? "text-red-700" : "text-green-700"}`}>{l.amount_minor < 0 ? "−" : "+"}{formatMoney(Math.abs(l.amount_minor), l.currency)}</span></li>))}</ul> },
];

export function WalletsView({ wallets, ledger, canAdjust }: { wallets: WalletRow[]; ledger: LedgerRow[]; canAdjust: boolean }) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"wallets" | "ledger">("wallets");
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = React.useTransition();

  function submit(form: FormData) {
    const amount = String(form.get("amount") ?? "");
    const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount.trim());
    if (!m) { setMessage({ ok: false, text: "Enter the amount as a number with up to two decimals." }); return; }
    const amountMinor = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
    start(async () => {
      const r = await adjustWallet({ walletId: form.get("walletId"), direction: form.get("direction"), amountMinor, reason: form.get("reason") });
      setMessage({ ok: r.ok, text: r.message });
      if (r.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2" role="tablist" aria-label="Wallet views">
        {(["wallets", "ledger"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`rounded-full px-4 py-2 text-sm font-semibold capitalize ${tab === t ? "bg-navy-950 text-white" : "border bg-card"}`}>{t === "ledger" ? "Ledger journal" : "Balances"}</button>
        ))}
      </div>
      <section className="rounded-[24px] border bg-card p-4 sm:p-6">
        {tab === "wallets"
          ? <DataTable title="Wallet balances" columns={walletColumns} data={wallets} pageSize={15} getRowId={(r) => r.wallet_id} searchPlaceholder="Search owner" empty={{ title: "No wallets yet", description: "A wallet opens the first time money is credited to a customer or business." }} />
          : <DataTable title="Ledger journal" columns={ledgerColumns} data={ledger} pageSize={15} searchPlaceholder="Search reference or kind" empty={{ title: "No ledger entries yet" }} />}
      </section>
      {canAdjust && wallets.length > 0 && (
        <section className="rounded-[24px] border bg-card p-5 sm:p-6">
          <h3 className="font-display text-lg font-bold">Manual adjustment</h3>
          <p className="mt-1 text-sm text-muted-foreground">Posts a balanced pair of entries against the adjustments account. Entries are never edited; correct a mistake with an opposite adjustment.</p>
          <form action={submit} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm font-medium lg:col-span-2">Wallet
              <SelectField name="walletId" required className="mt-1 h-11 w-full rounded-xl border bg-background px-3">
                {wallets.map((w) => <option key={w.wallet_id} value={w.wallet_id}>{w.owner} · {w.currency} · {formatMoney(w.balance_minor, w.currency)}</option>)}
              </SelectField></label>
            <label className="text-sm font-medium">Direction
              <SelectField name="direction" className="mt-1 h-11 w-full rounded-xl border bg-background px-3"><option value="credit">Credit (add)</option><option value="debit">Debit (remove)</option></SelectField></label>
            <label className="text-sm font-medium">Amount
              <input name="amount" inputMode="decimal" required placeholder="0.00" className="mt-1 h-11 w-full rounded-xl border bg-background px-3 font-mono" /></label>
            <label className="text-sm font-medium sm:col-span-2 lg:col-span-3">Reason (kept in the audit log)
              <input name="reason" required minLength={10} maxLength={500} className="mt-1 h-11 w-full rounded-xl border bg-background px-3" /></label>
            <button disabled={pending} className="h-11 self-end rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50">{pending ? "Posting…" : "Post adjustment"}</button>
          </form>
          {message && <p role="status" className={`mt-3 text-sm ${message.ok ? "text-green-700" : "text-red-700"}`}>{message.text}</p>}
        </section>
      )}
    </div>
  );
}
