"use client";

import * as React from "react";
import { FinanceNav } from "@/components/admin/finance/finance-shell";
import { Wallet, Receipt, ArrowDownToLine } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { COUNTER_METHOD_META, isCounterMethod } from "@/lib/payments/counter";
import { formatMoney } from "@/lib/pricing/engine";

export type PaymentRow = { id: string; reference: string; provider: string; amount_minor: number; currency: "NGN" | "GHS";
  status: string; initialized_at: string; verified_at: string | null; shipment_id: string | null };
export type InvoiceRow = { id: string; invoice_number: string; currency: "NGN" | "GHS"; total_minor: number; issued_at: string };

const paymentColumns: DataTableColumn<PaymentRow>[] = [
  { accessorKey: "reference", header: "Reference", meta: { label: "Reference" }, cell: ({row}) => <span className="font-mono text-xs">{row.original.reference}</span> },
  { accessorKey: "provider", header: "Provider", meta: { label: "Provider" }, cell: ({row}) => isCounterMethod(row.original.provider) ? `Counter: ${COUNTER_METHOD_META[row.original.provider].label}` : <span className="capitalize">{row.original.provider}</span> },
  { accessorKey: "amount_minor", header: "Amount", meta: { label: "Amount", csv: r => r.amount_minor }, cell: ({row}) => <span className="font-mono text-sm font-semibold">{formatMoney(row.original.amount_minor,row.original.currency)}</span> },
  { accessorKey: "currency", header: "Currency", meta: { label: "Currency" } },
  { accessorKey: "status", header: "Status", meta: { label: "Status" }, cell: ({row}) => <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${row.original.status === "verified" ? "bg-green-100 text-green-800" : "bg-muted text-muted-foreground"}`}>{row.original.status}</span> },
  { accessorKey: "initialized_at", header: "Started", meta: { label: "Started" }, cell: ({row}) => <span className="whitespace-nowrap text-xs">{new Date(row.original.initialized_at).toLocaleString("en-GB")}</span> },
];
const invoiceColumns: DataTableColumn<InvoiceRow>[] = [
  { accessorKey: "invoice_number", header: "Invoice", meta: { label: "Invoice" }, cell: ({row}) => <span className="font-mono text-xs">{row.original.invoice_number}</span> },
  { accessorKey: "total_minor", header: "Total", meta: { label: "Total", csv: r => r.total_minor }, cell: ({row}) => <span className="font-mono text-sm font-semibold">{formatMoney(row.original.total_minor,row.original.currency)}</span> },
  { accessorKey: "currency", header: "Currency", meta: { label: "Currency" } },
  { accessorKey: "issued_at", header: "Issued", meta: { label: "Issued" }, cell: ({row}) => <span className="whitespace-nowrap text-xs">{new Date(row.original.issued_at).toLocaleString("en-GB")}</span> },
];

export function FinanceOverview({ payments, invoices, preview }: { payments: PaymentRow[]; invoices: InvoiceRow[]; preview: boolean }) {
  const [tab, setTab] = React.useState<"payments" | "invoices">("payments");
  const paid = payments.filter(p => p.status === "verified");
  const totals = { NGN: paid.filter(p=>p.currency==="NGN").reduce((n,p)=>n+Number(p.amount_minor),0),
    GHS: paid.filter(p=>p.currency==="GHS").reduce((n,p)=>n+Number(p.amount_minor),0) };
  return <div className="mx-auto max-w-[1480px] space-y-6"><header className="rounded-[28px] bg-[#071c45] p-7 text-white"><span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]"><Wallet className="size-6"/></span><h2 className="font-display text-3xl font-bold">Finance</h2><p className="mt-2 text-sm text-[#c2d0ed]">Verified payments, invoices and exportable transaction records.</p></header><FinanceNav active="/admin/finance"/>{preview && <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Connect a staff account to see live finance records.</p>}<div className="grid gap-3 sm:grid-cols-3">{[
    {label:"Verified payments in view",value:preview ? "—" : paid.length,icon:Wallet},
    {label:"NGN in view",value:preview ? "—" : formatMoney(totals.NGN,"NGN"),icon:ArrowDownToLine},
    {label:"GHS in view",value:preview ? "—" : formatMoney(totals.GHS,"GHS"),icon:Receipt},
  ].map(card=><div key={card.label} className="rounded-[22px] border bg-card p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-xs font-semibold text-muted-foreground uppercase">{card.label}</p><card.icon className="size-4 text-blue-700 dark:text-highlight"/></div><p className="mt-3 font-display text-2xl font-bold tabular-nums">{card.value}</p></div>)}</div><div className="flex gap-2">{(["payments","invoices"] as const).map(t=><button key={t} type="button" onClick={()=>setTab(t)} className={`rounded-full px-4 py-2 text-sm font-semibold capitalize ${tab===t ? "bg-blue-700 text-white" : "border bg-card"}`}>{t}</button>)}</div><section className="rounded-[24px] border bg-card p-4 sm:p-6">{tab==="payments" ? <DataTable title="Payments" columns={paymentColumns} data={payments} pageSize={15} searchPlaceholder="Search reference or provider" empty={{title:"No payment records"}}/> : <DataTable title="Invoices" columns={invoiceColumns} data={invoices} pageSize={15} searchPlaceholder="Search invoice number" empty={{title:"No invoices issued"}}/>}</section><p className="text-xs text-muted-foreground">Showing up to 500 recent payments and invoices in your scope. Totals above cover this view only. Partner and rider payout requests are reviewed separately.</p></div>;
}
