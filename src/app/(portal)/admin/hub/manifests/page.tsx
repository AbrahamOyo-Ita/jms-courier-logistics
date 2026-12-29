import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ClipboardList } from "lucide-react";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { CreateManifestForm } from "@/components/admin/manifest-forms";

export default async function Page(){
  const session=await requireStaffPage(["super_admin","country_admin","office_manager"]);
  const scope=await getAdminScope();
  let offices:{id:string;name:string;city_id:string}[]=[];
  let cities:{id:string;name:string}[]=[];
  let partners:{id:string;name:string}[]=[];
  let manifests:{id:string;code:string;status:string;destination_city_id:string;created_at:string;origin_office_id:string}[]=[];
  if(session.kind==="user"&&adminConfigured()&&scope.available){const db=adminDb();const [o,c,p,m]=await Promise.all([
    db.from("offices").select("id,name,city_id").eq("is_active",true),db.from("cities").select("id,name").order("name"),
    db.from("organizations").select("id,name").eq("kind","partner").eq("status","approved"),
    db.from("manifests").select("id,code,status,destination_city_id,created_at,origin_office_id").order("created_at",{ascending:false}).limit(200)]);
    if(o.error||c.error||p.error||m.error)throw new Error("Unable to load manifests.");
    offices=(o.data??[]).filter(x=>scope.originCities===null||scope.originCities.includes(x.city_id));
    cities=c.data??[];partners=p.data??[];
    const visible=new Set(offices.map(x=>x.id));
    manifests=(m.data??[]).filter(x=>visible.has(x.origin_office_id)||
      (x.status==="dispatched"&&scope.originCities?.includes(x.destination_city_id)));
  }
  return <div className="mx-auto max-w-5xl space-y-6"><Link href="/admin/hub" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-highlight"><ArrowLeft className="size-4"/>Hub operations</Link><header className="rounded-[28px] bg-[#071c45] p-7 text-white"><span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]"><ClipboardList className="size-6"/></span><h2 className="font-display text-3xl font-bold">Manifests</h2><p className="mt-2 text-sm text-[#c2d0ed]">Consolidate scanned parcels and track dispatch handovers.</p></header><CreateManifestForm offices={offices} cities={cities} partners={partners}/><section className="rounded-[24px] border bg-card p-5"><h3 className="font-display text-lg font-bold">Recent manifests</h3><div className="mt-4 divide-y">{manifests.map(m=><Link key={m.id} href={`/admin/hub/manifests/${m.id}`} className="flex items-center gap-3 py-4 hover:text-blue-700"><span className="min-w-0 flex-1"><strong className="block font-mono text-sm">{m.code}</strong><span className="text-xs text-muted-foreground">To {cities.find(c=>c.id===m.destination_city_id)?.name??m.destination_city_id} · {new Date(m.created_at).toLocaleString("en-GB")}</span></span><span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold capitalize">{m.status}</span><ArrowUpRight className="size-4"/></Link>)}{manifests.length===0&&<p className="py-8 text-center text-sm text-muted-foreground">No manifests in this scope yet.</p>}</div></section></div>;
}
