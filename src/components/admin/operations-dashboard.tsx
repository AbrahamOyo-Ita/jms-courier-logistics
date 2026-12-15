"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Activity, ArrowRight, ArrowUpRight, Boxes, CircleAlert, Clock3, Package, ScanLine, ShieldCheck, Wallet } from "lucide-react";
import type { ShipmentStatus } from "@/lib/tracking/statuses";
import { StatusPill } from "@/components/ui/status-pill";
import type { AdminShipment } from "@/server/admin/operations";
import { formatMoney } from "@/lib/pricing/engine";

type Data = {
  todayBookings: number;
  weekly: { label: string; count: number }[];
  byStatus: Record<ShipmentStatus, number>;
  exceptionCount: number;
  slaBreaches: number;
  pendingApprovals: number;
  revenueToday: { NGN: number; GHS: number };
  recent: AdminShipment[];
};

const panel = "rounded-[28px] border border-border/70 bg-card shadow-[0_10px_40px_-26px_rgba(11,38,85,.25)]";

export function OperationsDashboard({ data, scope, preview }: { data: Data | null; scope: string; preview: boolean }) {
  const reduce = useReducedMotion();
  const enter = (delay = 0) => reduce ? {} : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: .48, delay, ease: [0.2, 0.7, 0.2, 1] as const } };
  const total = data ? Object.values(data.byStatus).reduce((a, b) => a + b, 0) : 0;
  const max = Math.max(1, ...(data?.weekly.map((d) => d.count) ?? []));
  const groups = [
    { label: "Booked", count: data?.byStatus.booked ?? 0, color: "bg-[#9bc3ff]" },
    { label: "In progress", count: data ? ["collected", "at_origin_hub", "export_cleared", "in_transit", "at_destination_hub", "out_for_delivery"].reduce((n, s) => n + data.byStatus[s as ShipmentStatus], 0) : 0, color: "bg-[#416fdf]" },
    { label: "Delivered", count: data?.byStatus.delivered ?? 0, color: "bg-[#43ba94]" },
    { label: "Exceptions", count: data?.exceptionCount ?? 0, color: "bg-[#eeb65e]" },
    { label: "Closed", count: (data?.byStatus.cancelled ?? 0) + (data?.byStatus.returned_to_sender ?? 0), color: "bg-[#9aa7ba]" },
  ];
  return <div className="mx-auto max-w-[1480px] space-y-6 pb-6">
    <motion.section {...enter()} className="relative isolate overflow-hidden rounded-[32px] bg-[#071c45] px-6 py-7 text-white shadow-[0_24px_70px_-38px_rgba(4,22,58,.8)] sm:px-9 sm:py-9">
      <div className="pointer-events-none absolute -top-24 right-[-3rem] size-[350px] rounded-full bg-[#2759a5]/35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-44 right-1/4 size-[360px] rounded-full bg-[#edbb68]/10 blur-3xl" />
      <div className="relative flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-widest text-[#e8b96b] uppercase"><Activity className="size-3.5" /> Live operations</div>
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Command center<span className="text-[#e6b665]">.</span></h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[#c2d0ed]">A clear view of the work moving through your network. Counts refresh when you reload the page.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white/90">{scope}</span>
          <Link href="/admin/shipments" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#efc273] px-4 text-sm font-bold text-[#152242] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Open shipments <ArrowUpRight className="size-4" /></Link>
        </div>
      </div>
    </motion.section>

    {preview && <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">Connect a staff account and Supabase to view live operations. Preview contains no sample figures.</div>}

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {[
        { label: "Bookings today", value: data?.todayBookings, icon: Package, note: "Created since 00:00 UTC", tone: "text-blue-700 bg-blue-100 dark:bg-blue-950" },
        { label: "Active shipments", value: data ? total - data.byStatus.delivered - data.byStatus.cancelled - data.byStatus.returned_to_sender : undefined, icon: Boxes, note: "Currently in the network", tone: "text-indigo-700 bg-indigo-100 dark:bg-indigo-950" },
        { label: "Exceptions", value: data?.exceptionCount, icon: CircleAlert, note: "Need an operations decision", tone: "text-amber-700 bg-amber-100 dark:bg-amber-950" },
        { label: "Past ETA", value: data?.slaBreaches, icon: Clock3, note: "Open and beyond estimate", tone: "text-rose-700 bg-rose-100 dark:bg-rose-950" },
        { label: "Pending approvals", value: data?.pendingApprovals, icon: ShieldCheck, note: "Partners, merchants and riders", tone: "text-teal-700 bg-teal-100 dark:bg-teal-950" },
        { label: "Revenue today", value: data ? `${formatMoney(data.revenueToday.NGN,"NGN",{compact:true})} · ${formatMoney(data.revenueToday.GHS,"GHS",{compact:true})}` : undefined, icon: Wallet, note: "Verified payments · by currency", tone: "text-slate-700 bg-slate-100 dark:bg-slate-800" },
      ].map((item, i) => <motion.div key={item.label} {...enter(.06 + i * .06)} className={`${panel} p-5 transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-xl`}>
        <div className="flex items-start justify-between"><span className="text-sm font-medium text-muted-foreground">{item.label}</span><span className={`grid size-10 place-items-center rounded-2xl ${item.tone}`}><item.icon className="size-5" /></span></div>
        <div className={`mt-3 font-display font-bold tracking-tight tabular-nums ${item.label === "Revenue today" ? "text-lg sm:text-xl" : "text-4xl"}`}>{item.value ?? "—"}</div>
        <p className="mt-2 text-xs text-muted-foreground">{item.note}</p>
      </motion.div>)}
    </div>

    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(330px,1fr)]">
      <motion.section {...enter(.23)} className={`${panel} min-w-0 p-6 sm:p-7`} aria-labelledby="booking-trend">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold tracking-[.14em] text-blue-700 uppercase">Volume</p><h3 id="booking-trend" className="mt-1 font-display text-xl font-bold">Bookings this week</h3><p className="mt-1 text-sm text-muted-foreground">Daily creations · UTC</p></div><span className="rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-muted-foreground">Last 7 days</span></div>
        <div className="mt-8 flex h-48 items-end gap-3 border-b border-border/70 pb-1 sm:gap-5" role="img" aria-label={`Bookings over seven days: ${data?.weekly.map(d => `${d.label} ${d.count}`).join(', ') ?? 'unavailable'}`}>
          {(data?.weekly ?? Array.from({length: 7}, (_, i) => ({label: ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][i]!, count: 0}))).map((day, i) => <div key={i} className="group relative flex h-full min-w-0 flex-1 items-end justify-center"><motion.div initial={reduce ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: .65, delay: .25 + i * .06, ease: [0.2, .7, .2, 1] }} style={{ height: `${Math.max(4, day.count / max * 100)}%`, transformOrigin: "bottom" }} className={`w-full max-w-16 rounded-t-xl ${day.count ? "bg-gradient-to-t from-[#244aa3] to-[#73a7f1] group-hover:from-[#14367d] group-hover:to-[#5494ec]" : "bg-muted"}`} /><span className="absolute -top-2 rounded-md bg-[#071c45] px-2 py-1 text-xs font-bold text-white opacity-0 transition-opacity group-hover:opacity-100">{day.count}</span></div>)}
        </div>
        <div className="mt-3 flex gap-3 sm:gap-5">{(data?.weekly ?? Array.from({length: 7}, (_, i) => ({label: ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][i]!}))).map((d,i) => <span key={i} className="min-w-0 flex-1 text-center text-[11px] font-medium text-muted-foreground">{d.label}</span>)}</div>
      </motion.section>
      <motion.section {...enter(.29)} className={`${panel} p-6 sm:p-7`} aria-labelledby="status-mix">
        <div><p className="text-xs font-bold tracking-[.14em] text-blue-700 uppercase">Network</p><h3 id="status-mix" className="mt-1 font-display text-xl font-bold">Shipment mix</h3><p className="mt-1 text-sm text-muted-foreground">Current status across your scope</p></div>
        <div className="mt-7 flex items-center gap-6"><div className="relative grid size-36 shrink-0 place-items-center rounded-full" style={{background: total ? `conic-gradient(#9bc3ff 0 ${groups[0]!.count/total*100}%, #416fdf 0 ${(groups[0]!.count+groups[1]!.count)/total*100}%, #43ba94 0 ${(groups[0]!.count+groups[1]!.count+groups[2]!.count)/total*100}%, #eeb65e 0 ${(groups[0]!.count+groups[1]!.count+groups[2]!.count+groups[3]!.count)/total*100}%, #9aa7ba 0 100%)` : "var(--muted)"}}><div className="grid size-24 place-content-center rounded-full bg-card text-center"><strong className="font-display text-2xl leading-none tabular-nums">{data ? total : "—"}</strong><span className="mt-1 text-[10px] font-medium text-muted-foreground uppercase">Shipments</span></div></div><ul className="min-w-0 flex-1 space-y-3">{groups.map(g => <li key={g.label} className="flex items-center justify-between gap-2 text-xs"><span className="flex items-center gap-2 text-muted-foreground"><span className={`size-2.5 rounded-full ${g.color}`} />{g.label}</span><strong className="tabular-nums">{data ? g.count : "—"}</strong></li>)}</ul></div>
      </motion.section>
    </div>

    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(330px,1fr)]">
      <motion.section {...enter(.34)} className={`${panel} overflow-hidden`} aria-labelledby="recent-title">
        <div className="flex items-center justify-between gap-3 px-6 py-5"><div><p className="text-xs font-bold tracking-[.14em] text-blue-700 uppercase">Movement</p><h3 id="recent-title" className="mt-1 font-display text-xl font-bold">Recent shipments</h3></div><Link href="/admin/shipments" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline">View all <ArrowRight className="size-4" /></Link></div>
        {data?.recent.length ? <ul className="divide-y divide-border/70">{data.recent.map(s => <li key={s.id}><Link href={`/admin/shipments/${s.id}`} className="flex flex-wrap items-center gap-3 px-6 py-4 transition-colors hover:bg-muted/50"><span className="grid size-10 place-items-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950"><Package className="size-4" /></span><span className="min-w-0 flex-1"><span className="block truncate font-mono text-xs font-bold sm:text-sm">{s.tracking_id}</span><span className="mt-1 block text-xs text-muted-foreground">{s.origin_city_id} → {s.destination_city_id}</span></span><StatusPill status={s.status} size="sm" /><ArrowUpRight className="size-4 text-muted-foreground" /></Link></li>)}</ul> : <div className="px-6 pb-8 text-sm text-muted-foreground">No shipments in this scope yet.</div>}
      </motion.section>
      <motion.section {...enter(.4)} className={`${panel} p-6`} aria-labelledby="work-title"><p className="text-xs font-bold tracking-[.14em] text-blue-700 uppercase">Workspace</p><h3 id="work-title" className="mt-1 font-display text-xl font-bold">Keep things moving</h3><div className="mt-5 space-y-2">
        {[
          {href:"/admin/hub", label:"Hub check-in", detail:"Scan and record a handover", icon:ScanLine},
          {href:"/admin/exceptions", label:"Exception queue", detail:"Resolve held and delayed parcels", icon:CircleAlert},
          {href:"/admin/partners", label:"Partner approvals", detail:"Review incoming applications", icon:ShieldCheck},
          {href:"/admin/finance", label:"Finance", detail:"Payments and reconciliation", icon:Wallet},
        ].map(a => <Link key={a.href} href={a.href} className="group flex items-center gap-3 rounded-2xl border border-border/70 p-3 transition-all hover:border-blue-300 hover:bg-blue-50/60 dark:hover:bg-blue-950/30"><span className="grid size-10 place-items-center rounded-xl bg-muted text-blue-700"><a.icon className="size-5" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{a.label}</span><span className="block truncate text-xs text-muted-foreground">{a.detail}</span></span><ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link>)}
      </div></motion.section>
    </div>
    <p className="text-xs text-muted-foreground">Revenue reflects verified payments only. Shipment status counts reflect current records.</p>
  </div>;
}
