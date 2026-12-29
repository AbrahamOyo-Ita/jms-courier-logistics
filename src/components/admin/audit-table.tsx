"use client";

import { DataTable, type DataTableColumn } from "@/components/ui/data-table";

export type AuditRow = { id: number; created_at: string; actor_id: string | null; action: string; entity_type: string; entity_id: string | null };

const columns: DataTableColumn<AuditRow>[] = [
  { accessorKey: "created_at", header: "When", meta: { label: "When" }, cell: ({ row }) => <span className="whitespace-nowrap text-xs">{new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(row.original.created_at))}</span> },
  { accessorKey: "action", header: "Action", meta: { label: "Action" }, cell: ({ row }) => <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-200">{row.original.action.replaceAll("_", " ")}</span> },
  { accessorKey: "entity_type", header: "Entity", meta: { label: "Entity" } },
  { accessorKey: "entity_id", header: "Record", meta: { label: "Record" }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.entity_id ?? "—"}</span> },
  { accessorKey: "actor_id", header: "Actor", meta: { label: "Actor" }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.actor_id ?? "System"}</span> },
];

export function AuditTable({ rows }: { rows: AuditRow[] }) {
  return <div className="rounded-[28px] border bg-card p-4 shadow-sm sm:p-6"><DataTable title="Audit log" columns={columns} data={rows} pageSize={20} searchPlaceholder="Search action, entity or actor" empty={{ title: "No audit events", description: "Staff changes will be recorded here." }} /></div>;
}
