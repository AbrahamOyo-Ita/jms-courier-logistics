import type { Metadata } from "next";
import Link from "next/link";
import { Bus, IdCard, Siren } from "lucide-react";

import { Gauge } from "@/components/dashboard/charts";
import { DashAction, DashCard, DashHead, Quiet, StatRail, WorkList } from "@/components/dashboard/kit";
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
  const approved = (vehicles ?? []).filter((v) => v.status === "approved").length;
  const seats = (trips ?? []).reduce((n, t) => n + t.seats_total, 0);
  const seatsSold = [...soldBy.values()].reduce((a, b) => a + b, 0);
  return (
    <div className="mx-auto max-w-[1280px] space-y-6 pb-8">
      <DashHead
        title={op.name}
        description="Your departures, fleet, earnings and open cases."
        actions={
          <DashAction href="/operator/trips" icon={Bus} tone="primary">
            Manage trips
          </DashAction>
        }
      />
      <StatRail
        stats={[
          {
            label: "Next departures",
            value: (trips ?? []).length,
            note: "Scheduled or under way",
            href: "/operator/trips",
          },
          {
            label: "To be settled",
            value: <span className="text-2xl">{formatMoney(unsettled, "NGN", { compact: true })}</span>,
            note: "After JMS commission",
            href: "/operator/settlements",
          },
          {
            label: "Approved fleet",
            value: approved,
            note: `of ${(vehicles ?? []).length} registered`,
            href: "/operator/fleet",
          },
          {
            label: "Open cases",
            value: openCases ?? 0,
            note: "Complaints and incidents",
            href: "/operator/cases",
            alert: Boolean(openCases),
          },
        ]}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">
        <DashCard title="Next departures" tone="tile" href="/operator/trips" hrefLabel="Open all trips">
          {trips?.length ? (
            <ul className="divide-y text-sm">
              {trips.map((t) => {
                const r = t.transport_routes as unknown as { origin: { name: string }; destination: { name: string } };
                const sold = soldBy.get(t.id) ?? 0;
                return (
                  <li key={t.id}>
                    <Link
                      href={`/operator/trips/${t.id}`}
                      className="group grid gap-x-4 gap-y-2 py-3.5 sm:grid-cols-[minmax(0,1fr)_9rem_auto] sm:items-center"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold group-hover:text-blue-700 dark:group-hover:text-highlight">
                          {r.origin.name} to {r.destination.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          <span className="font-mono">{t.reference}</span>, {tripDateTime(t.departure_at)}
                        </span>
                      </span>
                      <span>
                        <span className="block text-xs text-muted-foreground tabular-nums">
                          {sold} of {t.seats_total} seats sold
                        </span>
                        <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-full bg-secondary">
                          <span
                            className="block h-full rounded-full bg-mark"
                            style={{ width: `${t.seats_total ? (sold / t.seats_total) * 100 : 0}%` }}
                          />
                        </span>
                      </span>
                      <TripChip status={displayStatus(isTripPhase(t.status) ? t.status : "scheduled", t.is_delayed)} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Quiet icon={Bus} title="No upcoming trips">
              Schedule a departure from the Trips page and it will show here.
            </Quiet>
          )}
        </DashCard>
        <DashCard title="Seats sold" href="/operator/trips" hrefLabel="Open all trips">
          <Gauge
            good={seatsSold}
            bad={Math.max(0, seats - seatsSold)}
            goodLabel="sold"
            badLabel="still open"
            emptyLabel="No seats on sale yet"
          />
          <div className="mt-4 border-t pt-3">
            <WorkList
              rows={[
                { href: "/operator/cases", label: "Open cases", icon: Siren, count: openCases ?? null },
                { href: "/operator/drivers", label: "Licences to renew", icon: IdCard, count: expiring },
              ]}
            />
          </div>
        </DashCard>
      </div>
    </div>
  );
}
