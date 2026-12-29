import Link from "next/link";
import { LifeBuoy, Mail, Package } from "lucide-react";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { getAdminScope } from "@/server/admin/operations";
import { adminDb } from "@/server/db";
import { markContactHandled } from "@/server/actions/admin-support";
import { openTicketFromContactForm } from "@/server/actions/admin-cases";

type Message = { id: string; topic: string; name: string; email: string; tracking_id: string | null; message: string; handled_at: string | null; created_at: string };

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "support_agent"]);
  const scope = await getAdminScope();
  let rows: Message[] = [];
  let tickets: {id:string;subject:string;status:string;priority:string;created_at:string;sla_due_at:string|null;shipment_id:string|null}[] = [];
  if (session.kind === "user" && adminConfigured() && scope.available) {
    const { data, error } = await adminDb().from("contact_messages").select("id,topic,name,email,tracking_id,message,handled_at,created_at").order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error("Unable to load the support inbox.");
    rows = data ?? [];
    if (scope.originCities) {
      const ids = rows.map(r => r.tracking_id).filter((v): v is string => !!v);
      if (ids.length && scope.originCities.length) {
        const { data: shipments } = await adminDb().from("shipments").select("tracking_id").in("tracking_id", ids).in("origin_city_id", scope.originCities);
        const allowed = new Set((shipments ?? []).map(s => s.tracking_id));
        rows = rows.filter(r => r.tracking_id && allowed.has(r.tracking_id));
      } else rows = [];
    }
    const {data: ticketData,error:ticketError}=await adminDb().from("support_tickets").select("id,subject,status,priority,created_at,sla_due_at,shipment_id").order("created_at",{ascending:false}).limit(200);
    if(ticketError)throw new Error("Unable to load support tickets.");
    tickets=ticketData??[];
    if(scope.originCities){
      const ids=tickets.map(t=>t.shipment_id).filter((id):id is string=>!!id);
      const {data:shipments}=ids.length&&scope.originCities.length?await adminDb().from("shipments").select("id").in("id",ids).in("origin_city_id",scope.originCities):{data:[]};
      const allowed=new Set((shipments??[]).map(s=>s.id));
      tickets=tickets.filter(t=>!!t.shipment_id&&allowed.has(t.shipment_id));
    }
  }
  const open = rows.filter(r => !r.handled_at);
  const handled = rows.filter(r => r.handled_at);
  return <div className="mx-auto max-w-5xl space-y-6"><header className="relative overflow-hidden rounded-[28px] bg-[#071c45] p-7 text-white"><div className="absolute -right-16 -top-24 size-72 rounded-full bg-blue-500/20 blur-3xl"/><div className="relative"><span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]"><LifeBuoy className="size-6"/></span><h2 className="font-display text-3xl font-bold">Support inbox</h2><p className="mt-2 text-sm text-[#c2d0ed]">Triage messages, assign tickets, and track response deadlines.</p></div></header>
    <section className="rounded-[24px] border bg-card p-5"><h3 className="font-display text-xl font-bold">Tickets</h3><div className="mt-3 divide-y">{tickets.map(t=><Link key={t.id} href={`/admin/support/${t.id}`} className="flex flex-wrap items-center gap-3 py-4 hover:text-blue-700"><span className="min-w-0 flex-1"><strong className="block truncate text-sm">{t.subject}</strong><span className="text-xs text-muted-foreground">Opened {new Date(t.created_at).toLocaleString("en-GB")}{t.sla_due_at?` · SLA ${new Date(t.sla_due_at).toLocaleString("en-GB")}`:""}</span></span><span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold capitalize">{t.priority}</span><span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold capitalize">{t.status.replaceAll("_"," ")}</span></Link>)}{tickets.length===0&&<p className="py-6 text-sm text-muted-foreground">No tickets in your scope.</p>}</div></section>
    {!scope.available && <p className="rounded-2xl border bg-card p-5 text-sm text-muted-foreground">Connect a staff account to view live messages.</p>}
    <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-2xl border bg-card p-5"><p className="text-xs font-semibold text-muted-foreground uppercase">Open</p><p className="mt-2 font-display text-3xl font-bold">{scope.available ? open.length : "—"}</p></div><div className="rounded-2xl border bg-card p-5"><p className="text-xs font-semibold text-muted-foreground uppercase">Handled in this view</p><p className="mt-2 font-display text-3xl font-bold">{scope.available ? handled.length : "—"}</p></div></div>
    <section aria-label="Open messages" className="space-y-3"><h3 className="font-display text-xl font-bold">Needs a response</h3>{open.length ? open.map(r => <article key={r.id} className="rounded-[22px] border bg-card p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs font-bold tracking-wider text-blue-700 dark:text-highlight uppercase">{r.topic}</p><h4 className="mt-1 font-semibold">{r.name}</h4><p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("en-GB")}</p></div>{r.tracking_id && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs font-mono"><Package className="size-3"/>{r.tracking_id}</span>}</div><p className="mt-4 whitespace-pre-wrap text-sm leading-6">{r.message}</p><div className="mt-5 flex flex-wrap items-center gap-3 border-t pt-4"><form action={openTicketFromContactForm}><input type="hidden" name="contactId" value={r.id}/><button type="submit" className="h-10 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800">Open ticket</button></form><a href={`mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent(`JMS support: ${r.topic}`)}`} className="inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold hover:bg-muted"><Mail className="size-4"/>Reply by email</a><form action={markContactHandled}><input type="hidden" name="id" value={r.id}/><button type="submit" className="h-10 rounded-xl border px-4 text-sm font-semibold hover:bg-muted">Mark handled</button></form></div></article>) : <div className="rounded-[22px] border bg-card p-8 text-center text-sm text-muted-foreground">No open messages in your scope.</div>}</section>
    {handled.length > 0 && <section className="space-y-3"><h3 className="font-display text-xl font-bold">Recently handled</h3>{handled.slice(0, 10).map(r => <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card p-4 text-sm"><span><strong>{r.name}</strong> · {r.topic}</span><span className="text-xs text-muted-foreground">{new Date(r.handled_at!).toLocaleString("en-GB")}</span></div>)}</section>}
  </div>;
}
