"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Plus, Route as RouteIcon } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { createAdminRoute } from "@/server/actions/admin-routes";
import { SelectField } from "@/components/ui/form-fields";
import { NumberInput } from "@/components/ui/number-input";

type City = { id: string; name: string; country_code: string };
export type RouteRow = { id: string; origin_city_id: string; destination_city_id: string; service_tier: string;
  is_active: boolean; transit_days_min: number; transit_days_max: number; requires_customs: boolean };

export function RouteList({ rows, cities, preview }: { rows: RouteRow[]; cities: City[]; preview: boolean }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const name = (id: string) => cities.find(c => c.id === id)?.name ?? id;
  const columns: DataTableColumn<RouteRow>[] = [
    { accessorKey: "id", header: "Route", meta: { label: "Route" }, cell: ({ row }) => <Link href={`/admin/routes/${row.original.id}`} className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-highlight hover:underline" onClick={e=>e.stopPropagation()}>{name(row.original.origin_city_id)} → {name(row.original.destination_city_id)}<ArrowUpRight className="size-4"/></Link> },
    { accessorKey: "service_tier", header: "Service", meta: { label: "Service" }, cell: ({ row }) => <span className="capitalize">{row.original.service_tier.replaceAll("_"," ")}</span> },
    { accessorKey: "is_active", header: "Status", meta: { label: "Status", csv: row => row.is_active ? "Active" : "Inactive" }, cell: ({ row }) => <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${row.original.is_active ? "bg-green-100 text-green-800" : "bg-muted text-muted-foreground"}`}>{row.original.is_active ? "Active" : "Inactive"}</span> },
    { accessorKey: "transit_days_max", header: "Transit", meta: { label: "Transit", csv: row => `${row.transit_days_min}-${row.transit_days_max} days` }, cell: ({ row }) => <span className="text-sm">{row.original.transit_days_min}–{row.original.transit_days_max} days</span> },
  ];
  async function submit(formData: FormData) {
    setBusy(true); setMessage("");
    const result = await createAdminRoute({ originCityId: String(formData.get("origin")),
      destinationCityId: String(formData.get("destination")), serviceTier: String(formData.get("tier")),
      transitDaysMin: Number(formData.get("min")), transitDaysMax: Number(formData.get("max")), notes: String(formData.get("notes")) });
    setBusy(false);
    if (!result.ok) { setMessage(result.message); return; }
    router.push(`/admin/routes/${result.id}`);
  }
  return <div className="mx-auto max-w-[1480px] space-y-6"><header className="rounded-[28px] bg-[#071c45] p-7 text-white"><span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]"><RouteIcon className="size-6"/></span><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-3xl font-bold">Routes and rates</h2><p className="mt-2 text-sm text-[#c2d0ed]">Serviceability, transit windows and versioned prices.</p></div><button type="button" onClick={()=>setOpen(v=>!v)} disabled={preview} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#efc273] px-4 text-sm font-bold text-[#071c45] disabled:opacity-50"><Plus className="size-4"/>New route</button></div></header>{preview && <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">Connect a staff account and database to edit routes. Launch seed routes are shown for reference.</p>}
    {open && <form action={submit} className="grid gap-4 rounded-[24px] border bg-card p-5 sm:grid-cols-2 sm:p-6"><h3 className="font-display text-lg font-bold sm:col-span-2">Create a route</h3><label className="text-sm font-medium">Origin<SelectField name="origin" required className="mt-1 h-11 w-full rounded-xl border bg-background px-3"><option value="">Choose origin</option>{cities.map(c=><option key={c.id} value={c.id}>{c.name}, {c.country_code}</option>)}</SelectField></label><label className="text-sm font-medium">Destination<SelectField name="destination" required className="mt-1 h-11 w-full rounded-xl border bg-background px-3"><option value="">Choose destination</option>{cities.map(c=><option key={c.id} value={c.id}>{c.name}, {c.country_code}</option>)}</SelectField></label><label className="text-sm font-medium">Service<SelectField name="tier" className="mt-1 h-11 w-full rounded-xl border bg-background px-3">{["express","standard","air_express","road","sea"].map(t=><option key={t} value={t}>{t.replaceAll("_"," ")}</option>)}</SelectField></label><div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Min days<NumberInput name="min" min="0" defaultValue="1" required className="mt-1 h-11 w-full rounded-xl border bg-background px-3"/></label><label className="text-sm font-medium">Max days<NumberInput name="max" min="0" defaultValue="3" required className="mt-1 h-11 w-full rounded-xl border bg-background px-3"/></label></div><label className="text-sm font-medium sm:col-span-2">Notes<textarea name="notes" maxLength={1000} className="mt-1 min-h-20 w-full rounded-xl border bg-background p-3"/></label><div className="flex items-center gap-3 sm:col-span-2"><button disabled={busy} className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50">{busy ? "Saving…" : "Create route"}</button>{message && <p role="alert" className="text-sm text-red-700">{message}</p>}</div></form>}
    <section className="rounded-[24px] border bg-card p-4 sm:p-6"><DataTable title="Routes" columns={columns} data={rows} pageSize={20} searchPlaceholder="Search route or service" empty={{title:"No routes in this scope"}} onRowClick={row=>router.push(`/admin/routes/${row.id}`)} /></section></div>;
}
