import Link from "next/link";
import { ScanLine, Search, Warehouse } from "lucide-react";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminDb } from "@/server/db";
import { ScanForm } from "@/components/portal/scan-form";
import { HubChecks } from "@/components/admin/hub-checks";

export default async function Page({ searchParams }: { searchParams: Promise<{ tracking?: string }> }) {
  await requireStaffPage(["super_admin", "country_admin", "office_manager"]);
  const scope = await getAdminScope();
  const raw = (await searchParams).tracking?.trim().toUpperCase() ?? "";
  const tracking = /^JMS-[A-Z]{2}-[A-Z]{2}-\d{6}$/.test(raw) ? raw : "";
  let shipment: { id: string; tracking_id: string; origin_city_id: string; destination_city_id: string; status: string } | null = null;
  let parcels: { id: string; quantity: number; actual_grams: number; length_mm: number; width_mm: number; height_mm: number }[] = [];
  if (tracking && scope.available && scope.originCities?.length !== 0) {
    let q = adminDb().from("shipments").select("id,tracking_id,origin_city_id,destination_city_id,status").eq("tracking_id", tracking);
    if (scope.originCities) q = q.in("origin_city_id", scope.originCities);
    const { data } = await q.maybeSingle();
    shipment = data;
    if (shipment) {
      const {data:parcelRows} = await adminDb().from("shipment_parcels").select("id,quantity,actual_grams,length_mm,width_mm,height_mm").eq("shipment_id",shipment.id);
      parcels = parcelRows ?? [];
    }
  }
  return <div className="mx-auto max-w-5xl space-y-6">
    <header className="relative overflow-hidden rounded-[28px] bg-[#071c45] p-7 text-white"><div className="absolute -right-12 -top-24 size-72 rounded-full bg-blue-500/25 blur-3xl"/><div className="relative"><span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]"><Warehouse className="size-6"/></span><h2 className="font-display text-3xl font-bold">Hub operations</h2><p className="mt-2 text-sm text-[#c2d0ed]">Scan, inspect, measure and prepare parcels for dispatch.</p><Link href="/admin/hub/manifests" className="mt-4 inline-flex rounded-full bg-[#efc273] px-4 py-2 text-sm font-bold text-[#071c45]">Open manifests →</Link></div></header>
    <form action="/admin/hub" className="rounded-[24px] border bg-card p-5 shadow-sm sm:p-6"><label htmlFor="hub-tracking" className="text-sm font-semibold">Scan or enter tracking ID</label><div className="mt-2 flex flex-col gap-2 sm:flex-row"><div className="relative flex-1"><ScanLine className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"/><input id="hub-tracking" name="tracking" defaultValue={raw} placeholder="JMS-NG-GH-000001" autoCapitalize="characters" autoComplete="off" className="h-12 w-full rounded-xl border bg-background pl-11 pr-3 font-mono text-sm uppercase focus-visible:outline-2 focus-visible:outline-blue-500"/></div><button className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white hover:bg-blue-800"><Search className="size-4"/>Find shipment</button></div><p className="mt-2 text-xs text-muted-foreground">A USB or Bluetooth barcode scanner can enter the code into this field.</p></form>
    {raw && !tracking && <p role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Enter a complete JMS tracking ID.</p>}
    {tracking && !shipment && <p role="status" className="rounded-2xl border bg-card p-5 text-sm text-muted-foreground">No shipment was found in your assigned scope.</p>}
    {shipment && <><div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-5"><div><p className="font-mono text-sm font-bold">{shipment.tracking_id}</p><p className="mt-1 text-sm text-muted-foreground">{shipment.origin_city_id} → {shipment.destination_city_id} · {shipment.status.replaceAll("_", " ")}</p></div><Link href={`/admin/shipments/${shipment.id}`} className="text-sm font-semibold text-blue-700 dark:text-highlight hover:underline">Open full timeline →</Link></div><HubChecks shipmentId={shipment.id} parcels={parcels}/><ScanForm shipmentId={shipment.id} mode="staff" /></>}
  </div>;
}
