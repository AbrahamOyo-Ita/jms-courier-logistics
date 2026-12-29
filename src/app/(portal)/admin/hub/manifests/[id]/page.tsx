import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { ManifestActions, ManifestContractForm } from "@/components/admin/manifest-forms";

export default async function Page({params}:{params:Promise<{id:string}>}){
  const session=await requireStaffPage(["super_admin","country_admin","office_manager"]);
  if(session.kind!=="user"||!adminConfigured())notFound();
  const id=(await params).id;const scope=await getAdminScope();const db=adminDb();
  const {data:manifest}=await db.from("manifests").select("*").eq("id",id).maybeSingle();
  if(!manifest)notFound();
  const {data:office}=await db.from("offices").select("city_id,name").eq("id",manifest.origin_office_id).single();
  if(!office||!scope.available||(scope.originCities&&!scope.originCities.includes(office.city_id)&&
    !(manifest.status==="dispatched"&&scope.originCities.includes(manifest.destination_city_id))))notFound();
  const {data:items}=await db.from("manifest_shipments").select("shipment_id,bag_code,scanned_at").eq("manifest_id",id).order("scanned_at");
  const ids=(items??[]).map(i=>i.shipment_id);
  const {data:shipments}=ids.length?await db.from("shipments").select("id,tracking_id,status").in("id",ids):{data:[]};
  const byId=new Map((shipments??[]).map(s=>[s.id,s]));
  const {data:partner}=manifest.partner_org_id?await db.from("organizations").select("name").eq("id",manifest.partner_org_id).maybeSingle():{data:null};
  const {count:offered}=manifest.partner_org_id&&ids.length?await db.from("delivery_jobs").select("id",{count:"exact",head:true}).eq("kind","line_haul").eq("partner_org_id",manifest.partner_org_id).in("shipment_id",ids).in("status",["assigned","in_progress"]):{count:0};
  const canOffer=Boolean(partner)&&manifest.status!=="received"&&ids.length>0&&(!scope.originCities||scope.originCities.includes(office.city_id));
  return <div className="mx-auto max-w-5xl space-y-6"><Link href="/admin/hub/manifests" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-highlight"><ArrowLeft className="size-4"/>All manifests</Link><header className="rounded-[28px] bg-[#071c45] p-7 text-white"><span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]"><ClipboardList className="size-6"/></span><h2 className="font-display text-3xl font-bold">{manifest.code}</h2><p className="mt-2 text-sm text-[#c2d0ed]">{office.name} · {manifest.status} · {items?.length??0} scanned shipments</p></header><ManifestActions id={id} status={manifest.status} canLoad={scope.originCities===null||scope.originCities.includes(office.city_id)} canReceive={scope.originCities===null||scope.originCities.includes(manifest.destination_city_id)}/>{canOffer&&partner&&<ManifestContractForm id={id} partnerName={partner.name} offered={offered??0}/>}<section className="rounded-[24px] border bg-card p-5"><h3 className="font-display text-lg font-bold">Scanned shipments</h3><div className="mt-4 divide-y">{(items??[]).map(item=>{const shipment=byId.get(item.shipment_id);return <div key={item.shipment_id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><Link href={`/admin/shipments/${item.shipment_id}`} className="font-mono font-semibold text-blue-700 dark:text-highlight hover:underline">{shipment?.tracking_id??item.shipment_id}</Link><span className="text-xs text-muted-foreground">{item.bag_code?`Bag ${item.bag_code} · `:""}{shipment?.status.replaceAll("_"," ")}</span></div>;})}{!items?.length&&<p className="py-8 text-center text-sm text-muted-foreground">Scan a shipment into this manifest to begin.</p>}</div></section></div>;
}
