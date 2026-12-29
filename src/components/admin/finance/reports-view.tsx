"use client";

import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { formatMoney } from "@/lib/pricing/engine";

type Currency = "NGN" | "GHS";
export type MonthRow = {
  month: string; currency: Currency; payments: number; gross_minor: number; balance_minor: number;
  refunds_minor: number; net_minor: number; claims_wallet_minor: number;
};

const m = (key: keyof MonthRow, header: string): DataTableColumn<MonthRow> => ({
  accessorKey: key, header, meta: { label: header, csv: (r) => r[key] as number, align: "right" },
  cell: ({ row }) => <span className="font-mono text-sm">{formatMoney(row.original[key] as number, row.original.currency)}</span>,
});

const columns: DataTableColumn<MonthRow>[] = [
  { accessorKey: "month", header: "Month", meta: { label: "Month" }, cell: ({ row }) => <span className="font-semibold">{row.original.month}</span> },
  { accessorKey: "currency", header: "Currency", meta: { label: "Currency" } },
  { accessorKey: "payments", header: "Payments", meta: { label: "Payments", align: "right" } },
  m("gross_minor", "Bookings paid"),
  m("balance_minor", "Balance charges"),
  m("refunds_minor", "Refunds"),
  m("net_minor", "Net received"),
  m("claims_wallet_minor", "Claims to wallets"),
];

export function ReportsView({ rows }: { rows: MonthRow[] }) {
  return (
    <section className="rounded-[24px] border bg-card p-4 sm:p-6">
      <DataTable title="Monthly finance summary" columns={columns} data={rows} pageSize={24} searchPlaceholder="Search month or currency"
        empty={{ title: "No verified payments yet" }} getRowId={(r) => `${r.month}-${r.currency}`} />
    </section>
  );
}
