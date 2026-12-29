import { BarChart3, FileSpreadsheet, LayoutDashboard, Package, Search, Settings, Users, Wallet } from "lucide-react";

import { StatusPill } from "@/components/ui/status-pill";
import type { ShipmentStatus } from "@/lib/tracking/statuses";

/**
 * Illustration of the merchant dashboard (Phase 7 builds the real one). Built in
 * HTML and CSS so it stays sharp and light. Every number is sample data and is
 * labelled as such; none of it describes real JMS customers or volumes.
 */

const NAV = [
  { icon: LayoutDashboard, label: "Overview", active: true },
  { icon: Package, label: "Shipments" },
  { icon: FileSpreadsheet, label: "Bulk upload" },
  { icon: Wallet, label: "Wallet" },
  { icon: BarChart3, label: "Analytics" },
  { icon: Users, label: "Team" },
  { icon: Settings, label: "Developers" },
];

const KPIS = [
  { label: "Shipments this month", value: "128" },
  { label: "Delivered on time", value: "96%" },
  { label: "Wallet balance", value: "GH₵ 4,250" },
];

/** Relative bar heights (percent) for a 12-week sample trend. */
const WEEKS = [38, 44, 41, 52, 49, 58, 63, 57, 66, 72, 69, 80];

const ROWS: { id: string; ref: string; to: string; status: ShipmentStatus }[] = [
  { id: "JMS-GH-NG-000214", ref: "ORDER-1042", to: "Lekki, Lagos", status: "out_for_delivery" },
  { id: "JMS-GH-NG-000213", ref: "ORDER-1041", to: "Ikeja, Lagos", status: "in_transit" },
  { id: "JMS-GH-NG-000212", ref: "ORDER-1039", to: "Yaba, Lagos", status: "delivered" },
  { id: "JMS-GH-NG-000211", ref: "ORDER-1038", to: "Surulere, Lagos", status: "customs_hold" },
];

export function DashboardMock() {
  return (
    <figure className="flex flex-col gap-3">
      <div
        aria-hidden
        className="relative overflow-hidden rounded-[24px] border border-slate-100 bg-white shadow-soft select-none"
      >
        {/* Window bar */}
        <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
          <span className="size-2.5 rounded-full bg-slate-100 ring-1 ring-slate-400/40" />
          <span className="size-2.5 rounded-full bg-slate-100 ring-1 ring-slate-400/40" />
          <span className="size-2.5 rounded-full bg-slate-100 ring-1 ring-slate-400/40" />
          <span className="ml-3 truncate rounded-full bg-white px-3 py-1 font-mono text-xs text-slate-600 ring-1 ring-slate-100">
            jmslogistics.com/biz
          </span>
          <span className="ml-auto rounded-full bg-gold-100 px-2.5 py-1 text-[11px] font-semibold text-[#6b3f00]">
            Sample data
          </span>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-[180px_minmax(0,1fr)]">
          {/* Sidebar */}
          <div className="hidden flex-col gap-1 border-r border-slate-100 bg-navy-950 p-3 md:flex">
            <span className="mb-3 px-2 font-display text-lg font-extrabold text-white">JMS Business</span>
            {NAV.map((n) => (
              <span
                key={n.label}
                className={
                  n.active
                    ? "flex items-center gap-2 rounded-xl bg-white/10 px-2.5 py-2 text-sm font-medium text-white"
                    : "flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm text-white/70"
                }
              >
                <n.icon className="size-4" />
                {n.label}
              </span>
            ))}
          </div>
          {/* Main */}
          <div className="flex min-w-0 flex-col gap-4 p-4 md:p-5">
            <div className="flex items-center justify-between gap-3">
              <span className="font-display text-lg font-bold text-slate-900">Overview</span>
              <span className="flex h-9 min-w-0 items-center gap-2 rounded-full border border-slate-100 px-3 text-sm text-slate-600">
                <Search className="size-4 shrink-0" />
                <span className="truncate">Search tracking ID</span>
              </span>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
              {KPIS.map((k) => (
                <div key={k.label} className="rounded-2xl border border-slate-100 p-3">
                  <p className="text-xs text-slate-600">{k.label}</p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-slate-900">{k.value}</p>
                </div>
              ))}
            </div>
            <div className="rounded-2xl border border-slate-100 p-3">
              <p className="text-xs font-medium text-slate-600">Shipments per week</p>
              <div className="mt-3 flex h-24 items-end gap-1.5">
                {WEEKS.map((h, i) => (
                  <span
                    key={i}
                    className={
                      i === WEEKS.length - 1 ? "flex-1 rounded-t bg-blue-700" : "flex-1 rounded-t bg-blue-500/30"
                    }
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-100">
              {ROWS.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5 last:border-0"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="font-mono text-xs font-semibold text-slate-900">{r.id}</span>
                    <span className="truncate text-xs text-slate-600">
                      {r.ref} · {r.to}
                    </span>
                  </span>
                  <StatusPill status={r.status} size="sm" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <figcaption className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <span className="rounded-full border border-slate-400/40 px-2.5 py-0.5 text-xs font-semibold tracking-wide text-slate-600 uppercase">
          Illustration
        </span>
        The JMS business dashboard as we are building it. All figures, orders and tracking IDs shown are sample data.
      </figcaption>
    </figure>
  );
}
