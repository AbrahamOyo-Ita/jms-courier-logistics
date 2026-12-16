import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3 } from "lucide-react";

import { BizPage, Kpi, Panel } from "@/components/biz/biz-shell";
import { TripChip } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { NoOperator } from "@/components/transport/no-operator";
import { formatMoney } from "@/lib/pricing/engine";
import { displayStatus, isTripPhase } from "@/lib/transport/trip-status";
import { adminDb } from "@/server/db";
import { currentOperator } from "@/server/transport/context";

export const metadata: Metadata = { title: "Operator dashboard" };

export default async function Page() {
  const op = await currentOperator();
  if (!op) return <NoOperator />;
  const db = adminDb();
  const now = new Date().toISOString();
  const [{ data: trips }, { count: openCases }, { data: earnings }, { data: vehicles }, { data: drivers }] =
    await Promise.all([
      db
        .from("trips")
        .select(
          "id,reference,departure_at,status,is_delayed,seats_total,transport_routes(origin:terminals!transport_routes_origin_terminal_id_fkey(name),destination:terminals!transport_routes_destination_terminal_id_fkey(name))",
        )
        .eq("operator_id", op.orgId)
        .gte("departure_at", new Date(Date.now() - 12 * 3600_000).toISOString())
        .not("status", "in", "(completed,cancelled)")
        .order("departure_at")
        .limit(8),
      db
        .from("transport_cases")
        .select("id", { count: "exact", head: true })
        .eq("operator_id", op.orgId)
        .not("status", "in", "(resolved,closed)"),
      db.from("transport_earnings").select("net_minor,currency,settlement_id").eq("operator_id", op.orgId),
      db.from("vehicles").select("id,status").eq("operator_id", op.orgId),
      db.from("transport_drivers").select("id,status,licence_expires_on").eq("operator_id", op.orgId),
    ]);
  const ids = (trips ?? []).map((t) => t.id);
  const { data: sold } = ids.length
    ? await db.from("tickets").select("trip_id").in("trip_id", ids).neq("status", "cancelled")
    : { data: [] };
  const soldBy = new Map<string, number>();
  for (const s of sold ?? []) soldBy.set(s.trip_id, (soldBy.get(s.trip_id) ?? 0) + 1);
  const unsettled = (earnings ?? []).filter((e) => !e.settlement_id).reduce((s, e) => s + Number(e.net_minor), 0);
  const soon = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  const expiring = (drivers ?? []).filter((d) => d.licence_expires_on <= soon).length;
  return (
    <BizPage
      icon={BarChart3}
      eyebrow={op.name}
      title="Operator dashboard"
      description={`Updated ${now.slice(11, 16)} UTC. Trips, fleet, earnings and cases at a glance.`}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Upcoming trips" value={(trips ?? []).length} />
        <Kpi label="Unsettled earnings" value={formatMoney(unsettled, "NGN")} note="Net of JMS commission" />
        <Kpi
          label="Approved fleet"
          value={`${(vehicles ?? []).filter((v) => v.status === "approved").length}/${(vehicles ?? []).length}`}
        />
        <Kpi
          label="Open cases"
          value={openCases ?? 0}
          tone={openCases ? "warn" : "default"}
          note={expiring ? `${expiring} driver licence(s) expire within 30 days` : undefined}
        />
      </div>
      <Panel
        title="Next departures"
        action={
          <Link href="/operator/trips" className="text-sm font-semibold text-blue-700 underline">
            All trips
          </Link>
        }
      >
        {trips?.length ? (
          <ul className="divide-y text-sm">
            {trips.map((t) => {
              const r = t.transport_routes as unknown as { origin: { name: string }; destination: { name: string } };
              return (
                <li key={t.id}>
                  <Link
                    href={`/operator/trips/${t.id}`}
                    className="flex flex-wrap items-center gap-3 py-3 hover:bg-slate-50/60"
                  >
                    <span className="font-mono font-semibold">{t.reference}</span>
                    <span className="flex-1">
                      {r.origin.name} → {r.destination.name}
                      <span className="block text-muted-foreground">{tripDateTime(t.departure_at)}</span>
                    </span>
                    <span className="font-mono">
                      {soldBy.get(t.id) ?? 0}/{t.seats_total} sold
                    </span>
                    <TripChip status={displayStatus(isTripPhase(t.status) ? t.status : "scheduled", t.is_delayed)} />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No upcoming trips. Schedule departures from the Trips page.</p>
        )}
      </Panel>
    </BizPage>
  );
}
