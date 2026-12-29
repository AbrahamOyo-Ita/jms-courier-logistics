import { todayIso } from "@/lib/dates/calendar";
import type { Metadata } from "next";
import Link from "next/link";
import { Bus } from "lucide-react";

import { BizPage, Kpi, Panel } from "@/components/biz/biz-shell";
import { Chip } from "@/components/transport/chips";
import { PreviewNote } from "@/components/transport/preview-note";
import { MODE_META, SERVICE_STATUS_LABEL, isMode } from "@/lib/transport/modes";
import { adminDb } from "@/server/db";
import { CASE_PAGE_ROLES, FINANCE_PAGE_ROLES, transportStaffPage } from "@/server/transport/admin-page";

export const metadata: Metadata = { title: "Transport" };

export default async function Page() {
  const { live } = await transportStaffPage([...CASE_PAGE_ROLES, ...FINANCE_PAGE_ROLES]);
  const header = {
    icon: Bus,
    eyebrow: "JMS Logistics & Transport",
    title: "Transport operations",
    description:
      "Road, sea and air, launched in Nigeria first. Nothing is sold until its service, route, operator, agreement, vehicle, crew and fare pass the activation gate.",
  };
  if (!live)
    return (
      <BizPage {...header}>
        <PreviewNote />
      </BizPage>
    );
  const db = adminDb();
  const dayStart = new Date(`${todayIso()}T00:00:00+01:00`).toISOString();
  const dayEnd = new Date(Date.parse(dayStart) + 86_400_000).toISOString();
  const [services, ops, drivers, vehicles, docs, trips, cases, urgent, fares, refunds, approved, agreements] =
    await Promise.all([
      db.from("transport_services").select("id,mode,name,status").order("mode"),
      db
        .from("organizations")
        .select("id", { count: "exact", head: true })
        .eq("kind", "transport_operator")
        .eq("status", "submitted"),
      db.from("transport_drivers").select("id", { count: "exact", head: true }).eq("status", "submitted"),
      db.from("vehicles").select("id", { count: "exact", head: true }).eq("status", "submitted"),
      db.from("transport_documents").select("id", { count: "exact", head: true }).eq("status", "pending"),
      db.from("trips").select("id,status,is_delayed").gte("departure_at", dayStart).lt("departure_at", dayEnd),
      db.from("transport_cases").select("id", { count: "exact", head: true }).not("status", "in", "(resolved,closed)"),
      db
        .from("transport_cases")
        .select("id", { count: "exact", head: true })
        .eq("kind", "safety_incident")
        .not("status", "in", "(resolved,closed)"),
      db
        .from("fare_rules")
        .select("id", { count: "exact", head: true })
        .eq("is_placeholder", true)
        .eq("is_active", true),
      db.from("transport_refunds").select("id", { count: "exact", head: true }).eq("status", "pending"),
      db.from("organizations").select("id").eq("kind", "transport_operator").eq("status", "approved"),
      db.from("operator_agreements").select("operator_id").eq("status", "active"),
    ]);
  const withAgreement = new Set((agreements.data ?? []).map((a) => a.operator_id));
  const noAgreement = (approved.data ?? []).filter((o) => !withAgreement.has(o.id)).length;
  const today = trips.data ?? [];
  return (
    <BizPage {...header}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Trips today"
          value={today.length}
          note={`${today.filter((t) => t.is_delayed).length} delayed · ${today.filter((t) => t.status === "cancelled").length} cancelled`}
        />
        <Kpi
          label="Applications to review"
          value={(ops.count ?? 0) + (drivers.count ?? 0) + (vehicles.count ?? 0)}
          note={`${docs.count ?? 0} documents pending`}
          tone={(ops.count ?? 0) + (drivers.count ?? 0) + (vehicles.count ?? 0) ? "warn" : "default"}
        />
        <Kpi
          label="Open cases"
          value={cases.count ?? 0}
          note={`${urgent.count ?? 0} safety incidents`}
          tone={urgent.count ? "warn" : "default"}
        />
        <Kpi label="Fares awaiting confirmation" value={fares.count ?? 0} tone={fares.count ? "warn" : "default"} />
        <Kpi label="Refunds awaiting approval" value={refunds.count ?? 0} tone={refunds.count ? "warn" : "default"} />
        <Kpi
          label="Approved partners without an agreement"
          value={noAgreement}
          note="They can't sell until one is active"
          tone={noAgreement ? "warn" : "default"}
        />
      </div>
      <Panel
        title="Services"
        description="A service goes live only when every required checklist item is confirmed and signed off."
      >
        <ul className="divide-y text-sm">
          {(services.data ?? []).map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span>
                <span className="font-semibold">{s.name}</span>
                <span className="block text-muted-foreground">{MODE_META[isMode(s.mode) ? s.mode : "road"].label}</span>
              </span>
              <Chip tone={s.status === "active" ? "success" : s.status === "suspended" ? "danger" : "warning"}>
                {SERVICE_STATUS_LABEL[s.status] ?? s.status}
              </Chip>
            </li>
          ))}
        </ul>
        <Link
          href="/admin/transport/services"
          className="mt-3 inline-block text-sm font-semibold text-blue-700 dark:text-highlight hover:underline"
        >
          Open the compliance checklists
        </Link>
      </Panel>
    </BizPage>
  );
}
