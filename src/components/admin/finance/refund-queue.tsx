"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { formatMoney } from "@/lib/pricing/engine";
import { approveRefund, cancelRefund, checkRefund, collectBalanceCharge, waiveBalanceCharge } from "@/server/actions/admin-finance";
import { isCounterMethod } from "@/lib/payments/counter";
import { CollectBalance } from "./collect-balance";
import { StatusChip } from "./finance-shell";
import { confirmDialog, reasonDialog } from "@/components/ui/confirm-dialog";

type Currency = "NGN" | "GHS";
export type RefundRow = {
  id: string; reference: string; amount_minor: number; currency: Currency; status: string; reason: string;
  created_at: string; shipment_id: string | null; tracking_id: string | null; claim_id: string | null;
  provider: string; measurement_id: string | null; requested_by_me: boolean; provider_refund_id: string | null;
};
export type ChargeRow = {
  id: string; amount_minor: number; currency: Currency; status: string; created_at: string;
  shipment_id: string; tracking_id: string | null; paid_at: string | null;
  /** The customer has no JMS account, so staff take this at the counter. */
  walk_in: boolean;
};

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const run = async (key: string, fn: () => Promise<{ ok: boolean; message: string }>) => {
    setBusy(key); setMessage(null);
    const r = await fn();
    setBusy(null); setMessage({ ok: r.ok, text: r.message });
    router.refresh();
  };
  return { busy, message, run };
}

const btn = "h-8 rounded-lg px-3 text-xs font-bold disabled:opacity-50";

export function RefundQueue({ refunds, charges, isSuperAdmin }: { refunds: RefundRow[]; charges: ChargeRow[]; isSuperAdmin: boolean }) {
  const { busy, message, run } = useAction();
  const [tab, setTab] = React.useState<"open" | "all" | "charges">("open");
  const open = refunds.filter((r) => r.status === "requested" || r.status === "processing");

  const ask = (title: string, confirmLabel: string) => reasonDialog({ title, confirmLabel, danger: true });

  const refundColumns: DataTableColumn<RefundRow>[] = [
    { accessorKey: "tracking_id", header: "Shipment", meta: { label: "Shipment" }, cell: ({ row }) => row.original.shipment_id
      ? <Link href={`/admin/shipments/${row.original.shipment_id}`} className="font-mono text-xs font-semibold text-blue-700 dark:text-highlight">{row.original.tracking_id ?? "Open"}</Link> : "—" },
    { accessorKey: "amount_minor", header: "Amount", meta: { label: "Amount", csv: (r) => r.amount_minor },
      cell: ({ row }) => <span className="font-mono text-sm font-semibold">{formatMoney(row.original.amount_minor, row.original.currency)}</span> },
    { accessorKey: "reason", header: "Reason", meta: { label: "Reason" }, cell: ({ row }) => <span className="line-clamp-2 max-w-xs text-xs">
      {row.original.claim_id ? <Link href={`/admin/claims/${row.original.claim_id}`} className="mr-1 font-semibold text-blue-700 dark:text-highlight">Claim</Link> : null}
      {row.original.measurement_id ? <span className="mr-1 font-semibold">Re-weigh ·</span> : null}{row.original.reason}</span> },
    { accessorKey: "status", header: "Status", meta: { label: "Status" }, cell: ({ row }) => <StatusChip status={row.original.status} /> },
    { accessorKey: "created_at", header: "Requested", meta: { label: "Requested" }, cell: ({ row }) => <span className="whitespace-nowrap text-xs">{new Date(row.original.created_at).toLocaleString("en-GB")}</span> },
    { id: "actions", header: "Actions", enableSorting: false, cell: ({ row }) => {
      const r = row.original;
      if (r.status === "requested") {
        const blocked = r.requested_by_me && !isSuperAdmin;
        const byHand = isCounterMethod(r.provider);
        return <div className="flex gap-1.5">
          <button type="button" disabled={!!busy || blocked} title={blocked ? "Another finance colleague must approve a refund you requested" : undefined}
            onClick={async () => {
              if (await confirmDialog(byHand
                ? { title: `Has the customer received ${formatMoney(r.amount_minor, r.currency)}?`, description: "They paid at a JMS counter, so the money is handed back by hand. This records that it was.", confirmLabel: "Yes, it is paid back" }
                : { title: `Send ${formatMoney(r.amount_minor, r.currency)} back?`, description: "The money goes to the customer's card or bank account.", confirmLabel: "Approve and send" }))
                void run(r.id, () => approveRefund(r.id));
            }}
            className={`${btn} bg-blue-700 text-white`}>{busy === r.id ? "Saving…" : byHand ? "Record as paid back" : "Approve and send"}</button>
          <button type="button" disabled={!!busy} onClick={async () => { const reason = await ask("Cancel this refund?", "Cancel refund"); if (reason) void run(r.id, () => cancelRefund({ refundId: r.id, reason })); }}
            className={`${btn} border`}>Cancel</button>
        </div>;
      }
      if (r.status === "processing")
        return <button type="button" disabled={!!busy} onClick={() => run(r.id, () => checkRefund(r.id))} className={`${btn} border`}>{busy === r.id ? "Checking…" : "Check status"}</button>;
      return <span className="font-mono text-[11px] text-muted-foreground">{r.provider_refund_id ?? ""}</span>;
    } },
  ];

  const chargeColumns: DataTableColumn<ChargeRow>[] = [
    { accessorKey: "tracking_id", header: "Shipment", meta: { label: "Shipment" }, cell: ({ row }) =>
      <Link href={`/admin/shipments/${row.original.shipment_id}`} className="font-mono text-xs font-semibold text-blue-700 dark:text-highlight">{row.original.tracking_id ?? "Open"}</Link> },
    { accessorKey: "amount_minor", header: "Balance", meta: { label: "Balance", csv: (r) => r.amount_minor },
      cell: ({ row }) => <span className="font-mono text-sm font-semibold">{formatMoney(row.original.amount_minor, row.original.currency)}</span> },
    { accessorKey: "status", header: "Status", meta: { label: "Status" }, cell: ({ row }) => <StatusChip status={row.original.status} /> },
    { accessorKey: "created_at", header: "Opened", meta: { label: "Opened" }, cell: ({ row }) => <span className="whitespace-nowrap text-xs">{new Date(row.original.created_at).toLocaleString("en-GB")}</span> },
    { id: "actions", header: "Actions", enableSorting: false, cell: ({ row }) => row.original.status === "pending"
      ? <div className="flex gap-1.5">{row.original.walk_in ? <CollectBalance charge={row.original} disabled={!!busy} onCollect={(input) => run(row.original.id, () => collectBalanceCharge(input))} /> : null}<button type="button" disabled={!!busy} onClick={async () => { const reason = await reasonDialog({ title: "Waive this balance?", confirmLabel: "Waive balance", minLength: 5, danger: true }); if (reason) void run(row.original.id, () => waiveBalanceCharge({ chargeId: row.original.id, reason })); }}
          className={`${btn} border`}>Waive</button></div> : null },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Refund views">
        {([["open", `Needs action (${open.length})`], ["all", "All refunds"], ["charges", "Balance charges"]] as const).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === key ? "bg-navy-950 text-white" : "border bg-card"}`}>{label}</button>
        ))}
      </div>
      {message && <p role="status" className={`rounded-xl px-4 py-3 text-sm ${message.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>{message.text}</p>}
      <section className="rounded-[24px] border bg-card p-4 sm:p-6">
        {tab === "charges"
          ? <DataTable title="Balance charges" columns={chargeColumns} data={charges} pageSize={15} searchPlaceholder="Search tracking ID" empty={{ title: "No balance charges", description: "They open automatically when a parcel weighs more at the hub than booked." }} />
          : <DataTable title="Refunds" columns={refundColumns} data={tab === "open" ? open : refunds} pageSize={15} searchPlaceholder="Search tracking ID or reason"
              empty={{ title: tab === "open" ? "Nothing waiting" : "No refunds yet", description: "Refunds open from hub re-weighing, claims and shipment cancellations." }} />}
      </section>
    </div>
  );
}
