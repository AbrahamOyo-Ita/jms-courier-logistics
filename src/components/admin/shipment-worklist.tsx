"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Package, SlidersHorizontal } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { StatusPill } from "@/components/ui/status-pill";
import { STATUS_META } from "@/lib/tracking/statuses";
import type { AdminShipment } from "@/server/admin/operations";
import { SelectField } from "@/components/ui/form-fields";

const formatDate = (value: string) => new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));

export function ShipmentWorklist({ rows, title, description, preview, exceptions = false }: { rows: AdminShipment[]; title: string; description: string; preview: boolean; exceptions?: boolean }) {
  const [status, setStatus] = React.useState("all");
  const filtered = React.useMemo(() => rows.filter(r => status === "all" || r.status === status), [rows, status]);
  const columns = React.useMemo<DataTableColumn<AdminShipment>[]>(() => [
    { accessorKey: "tracking_id", header: "Tracking ID", meta: { label: "Tracking ID" }, cell: ({ row }) => <Link href={`/admin/shipments/${row.original.id}`} className="inline-flex items-center gap-1 font-mono text-xs font-bold text-blue-700 dark:text-highlight hover:underline" onClick={e => e.stopPropagation()}>{row.original.tracking_id}<ArrowUpRight className="size-3.5" /></Link> },
    { id: "route", header: "Route", accessorFn: row => `${row.origin_city_id} → ${row.destination_city_id}`, meta: { label: "Route", csv: row => `${row.origin_city_id} to ${row.destination_city_id}` }, cell: ({ row }) => <span className="text-sm capitalize">{row.original.origin_city_id.replaceAll("-", " ")} <span className="text-muted-foreground">→</span> {row.original.destination_city_id.replaceAll("-", " ")}</span> },
    { accessorKey: "status", header: "Status", meta: { label: "Status", csv: row => STATUS_META[row.status]?.label ?? row.status }, cell: ({ row }) => <StatusPill status={row.original.status} size="sm" /> },
    { accessorKey: "created_at", header: "Booked", meta: { label: "Booked", csv: row => row.created_at }, cell: ({ row }) => <span className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(row.original.created_at)}</span> },
    { accessorKey: "eta", header: "ETA", meta: { label: "ETA", csv: row => row.eta ?? "" }, cell: ({ row }) => <span className="whitespace-nowrap text-xs text-muted-foreground">{row.original.eta ? formatDate(row.original.eta) : "—"}</span> },
  ], []);
  return <div className="mx-auto max-w-[1480px] space-y-6">
    <header className="relative overflow-hidden rounded-[28px] bg-[#071c45] p-6 text-white shadow-lg sm:p-8"><div className="absolute -right-20 -top-28 size-72 rounded-full bg-blue-500/20 blur-3xl" /><div className="relative flex items-center gap-4"><span className="grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]">{exceptions ? <SlidersHorizontal className="size-6" /> : <Package className="size-6" />}</span><div><h2 className="font-display text-2xl font-bold sm:text-3xl">{title}</h2><p className="mt-1 text-sm text-[#c2d0ed]">{description}</p></div></div></header>
    {preview && <p className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">Live records require a connected staff account.</p>}
    <div className="grid gap-3 sm:grid-cols-3">{[
      {label: "In this view", value: rows.length},
      {label: "Needs attention", value: rows.filter(r => ["on_hold","customs_hold","delivery_attempted","address_issue","damaged"].includes(r.status)).length},
      {label: "Past ETA", value: rows.filter(r => r.eta && new Date(r.eta) < new Date() && !["delivered","cancelled","returned_to_sender"].includes(r.status)).length},
    ].map(m => <div key={m.label} className="rounded-[22px] border bg-card p-5 shadow-sm"><p className="text-xs font-semibold text-muted-foreground uppercase">{m.label}</p><p className="mt-2 font-display text-3xl font-bold tabular-nums">{preview ? "—" : m.value}</p></div>)}</div>
    <section className="rounded-[28px] border bg-card p-4 shadow-sm sm:p-6" aria-label={title}>
      <DataTable columns={columns} data={filtered} title={title} pageSize={15} searchPlaceholder="Search tracking ID, route or status" onRowClick={row => { window.location.href = `/admin/shipments/${row.id}`; }} empty={{ title: exceptions ? "No open exceptions" : "No shipments yet", description: exceptions ? "Held and delayed shipments will appear here." : "Bookings will appear here once they are created." }} toolbar={<label className="flex items-center gap-2 text-sm"><span className="sr-only">Filter status</span><SelectField value={status} onChange={e => setStatus(e.target.value)} className="h-10 max-w-44 rounded-xl border bg-background px-3 text-sm"><option value="all">All statuses</option>{Object.entries(STATUS_META).map(([key, meta]) => <option key={key} value={key}>{meta.label}</option>)}</SelectField></label>} />
      {rows.length >= 500 && <p className="mt-3 text-xs text-muted-foreground">Showing the 500 most recent records. Use the export for the current view.</p>}
    </section>
  </div>;
}
