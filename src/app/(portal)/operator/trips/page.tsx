import type { Metadata } from "next";
import Link from "next/link";
import { Bus } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { ActionForm } from "@/components/transport/action-form";
import { TripChip } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { NoOperator } from "@/components/transport/no-operator";
import { displayStatus, isTripPhase } from "@/lib/transport/trip-status";
import { scheduleTrips } from "@/server/actions/transport-ops";
import { adminDb } from "@/server/db";
import { currentOperator } from "@/server/transport/context";

export const metadata: Metadata = { title: "Trips" };

export default async function Page() {
  const op = await currentOperator();
  if (!op) return <NoOperator />;
  const db = adminDb();
  const [{ data: trips }, { data: routes }, { data: vehicles }, { data: drivers }] = await Promise.all([
    db
      .from("trips")
      .select(
        "id,reference,departure_at,status,is_delayed,transport_routes(origin:terminals!transport_routes_origin_terminal_id_fkey(name),destination:terminals!transport_routes_destination_terminal_id_fkey(name))",
      )
      .eq("operator_id", op.orgId)
      .gte("departure_at", new Date(Date.now() - 7 * 86_400_000).toISOString())
      .order("departure_at")
      .limit(200),
    db
      .from("transport_routes")
      .select(
        "id,duration_minutes,origin:terminals!transport_routes_origin_terminal_id_fkey(name),destination:terminals!transport_routes_destination_terminal_id_fkey(name),transport_services!inner(mode,status,crew_managed)",
      )
      .eq("is_active", true)
      .in("transport_services.mode", op.modes),
    db.from("vehicles").select("id,registration,make_model,mode").eq("operator_id", op.orgId).eq("status", "approved"),
    db.from("transport_drivers").select("id,full_name").eq("operator_id", op.orgId).eq("status", "approved"),
  ]);
  const crewNeeded = (routes ?? []).some(
    (r) => (r.transport_services as unknown as { crew_managed: boolean }).crew_managed,
  );
  const routeLabel = (r: { origin: unknown; destination: unknown }) =>
    `${(r.origin as { name: string }).name} → ${(r.destination as { name: string }).name}`;
  return (
    <BizPage
      icon={Bus}
      eyebrow={op.name}
      title="Trips"
      description="Schedule departures and run them. JMS checks every vehicle, driver and document before a trip can be created or sold."
    >
      <Panel
        title="Schedule departures"
        description="Choose an approved vehicle, and a driver or captain where the service needs one. Flights need the flight number. Repeat daily to publish a week or a month at once."
      >
        {routes?.length && vehicles?.length && (drivers?.length || !crewNeeded) ? (
          <ActionForm
            action={scheduleTrips}
            submitLabel="Schedule"
            fields={[
              {
                name: "routeId",
                label: "Route",
                type: "select",
                required: true,
                options: routes.map((r) => ({ value: r.id, label: routeLabel(r) })),
              },
              { name: "departureAt", label: "First departure (local time)", type: "datetime-local", required: true },
              {
                name: "vehicleId",
                label: "Vehicle",
                type: "select",
                required: true,
                options: vehicles.map((v) => ({ value: v.id, label: `${v.registration} · ${v.make_model}` })),
              },
              {
                name: "driverId",
                label: crewNeeded ? "Driver or captain" : "Crew (not needed for flights)",
                type: "select",
                options: (drivers ?? []).map((d) => ({ value: d.id, label: d.full_name })),
              },
              {
                name: "repeatDays",
                label: "Repeat daily for (days)",
                type: "number",
                min: 1,
                max: 30,
                defaultValue: 1,
              },
              {
                name: "externalRef",
                label: "Flight number (required for flights) or voyage code",
                placeholder: "e.g. JM123",
              },
            ]}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            You need at least one active JMS route for your modes, one approved vehicle and one approved driver before
            you can schedule.{" "}
            <Link href="/operator/fleet" className="font-semibold text-blue-700 dark:text-highlight underline">
              Fleet
            </Link>{" "}
            ·{" "}
            <Link href="/operator/drivers" className="font-semibold text-blue-700 dark:text-highlight underline">
              Drivers
            </Link>
          </p>
        )}
      </Panel>
      <Panel title="Departures">
        {trips?.length ? (
          <ul className="divide-y text-sm">
            {trips.map((t) => (
              <li key={t.id}>
                <Link
                  href={`/operator/trips/${t.id}`}
                  className="flex flex-wrap items-center gap-3 py-3 hover:bg-slate-50/60"
                >
                  <span className="font-mono font-semibold">{t.reference}</span>
                  <span className="flex-1">
                    {routeLabel(t.transport_routes as unknown as { origin: unknown; destination: unknown })}
                  </span>
                  <span className="text-muted-foreground">{tripDateTime(t.departure_at)}</span>
                  <TripChip status={displayStatus(isTripPhase(t.status) ? t.status : "scheduled", t.is_delayed)} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No departures yet.</p>
        )}
      </Panel>
    </BizPage>
  );
}
