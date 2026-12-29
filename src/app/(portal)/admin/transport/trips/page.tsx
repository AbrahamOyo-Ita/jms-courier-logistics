import type { Metadata } from "next";
import Link from "next/link";
import { Ticket } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { ActionForm } from "@/components/transport/action-form";
import { Empty, TripChip } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { PreviewNote } from "@/components/transport/preview-note";
import { displayStatus, isTripPhase } from "@/lib/transport/trip-status";
import { scheduleTrips } from "@/server/actions/transport-ops";
import { adminDb } from "@/server/db";
import { CASE_PAGE_ROLES, transportStaffPage } from "@/server/transport/admin-page";
import { DateField } from "@/components/ui/form-fields";

export const metadata: Metadata = { title: "Trips" };

export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string; q?: string }> }) {
  const { live, managesMode } = await transportStaffPage(CASE_PAGE_ROLES);
  const sp = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "")
    ? sp.date!
    : new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);
  const header = {
    icon: Ticket,
    eyebrow: "JMS Logistics & Transport",
    title: "Trips",
    description: "Every scheduled trip, its live status and manifest. Search by trip, booking or ticket reference.",
  };
  if (!live)
    return (
      <BizPage {...header}>
        <PreviewNote />
      </BizPage>
    );
  const db = adminDb();
  const q = (sp.q ?? "").trim().toUpperCase();
  let tripIds: string[] | null = null;
  if (q) {
    const [{ data: t }, { data: b }, { data: k }] = await Promise.all([
      db.from("trips").select("id").eq("reference", q),
      db.from("transport_bookings").select("trip_id").eq("reference", q),
      db.from("tickets").select("trip_id").eq("reference", q),
    ]);
    tripIds = [...(t ?? []).map((x) => x.id), ...(b ?? []).map((x) => x.trip_id), ...(k ?? []).map((x) => x.trip_id)];
  }
  let query = db
    .from("trips")
    .select(
      "id,reference,mode,departure_at,status,is_delayed,seats_total,organizations(name),transport_drivers(full_name),transport_routes(origin:terminals!transport_routes_origin_terminal_id_fkey(name),destination:terminals!transport_routes_destination_terminal_id_fkey(name))",
    )
    .order("departure_at")
    .limit(200);
  if (tripIds) query = query.in("id", tripIds.length ? tripIds : ["00000000-0000-0000-0000-000000000000"]);
  else {
    const start = new Date(`${date}T00:00:00+01:00`).toISOString();
    query = query.gte("departure_at", start).lt("departure_at", new Date(Date.parse(start) + 86_400_000).toISOString());
  }
  const { data: trips } = await query;
  const ids = (trips ?? []).map((t) => t.id);
  const { data: sold } = ids.length
    ? await db.from("tickets").select("trip_id").in("trip_id", ids).neq("status", "cancelled")
    : { data: [] };
  return (
    <BizPage {...header}>
      <form className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="date">
          Date
        </label>
        <DateField
          id="date"
          name="date"
          defaultValue={date}
          className="min-w-44"
        />
        <label className="sr-only" htmlFor="q">
          Reference
        </label>
        <input
          id="q"
          name="q"
          defaultValue={sp.q ?? ""}
          placeholder="TRP-, JMT- or ticket reference"
          className="h-11 min-w-60 flex-1 rounded-xl border bg-card px-3 font-mono text-sm"
        />
        <button className="h-11 rounded-xl bg-navy-900 px-5 text-sm font-bold text-white">Show</button>
      </form>
      <Panel>
        {trips?.length ? (
          <ul className="divide-y text-sm">
            {trips.map((t) => {
              const r = t.transport_routes as unknown as { origin: { name: string }; destination: { name: string } };
              const phase = isTripPhase(t.status) ? t.status : "scheduled";
              return (
                <li key={t.id}>
                  <Link
                    href={`/admin/transport/trips/${t.id}`}
                    className="flex flex-wrap items-center gap-3 py-3 hover:bg-slate-50"
                  >
                    <span className="w-28 font-mono font-semibold">{t.reference}</span>
                    <span className="min-w-48 flex-1">
                      <span className="font-semibold">
                        {r.origin.name} → {r.destination.name}
                      </span>
                      <span className="block text-muted-foreground">
                        {tripDateTime(t.departure_at)} · {(t.organizations as unknown as { name: string }).name} ·{" "}
                        {(t.transport_drivers as unknown as { full_name: string }).full_name}
                      </span>
                    </span>
                    <span className="font-mono">
                      {(sold ?? []).filter((s) => s.trip_id === t.id).length}/{t.seats_total}
                    </span>
                    <TripChip status={displayStatus(phase, t.is_delayed)} />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty title="No trips" body={q ? "Nothing matches that reference." : "No trips depart on this date."} />
        )}
      </Panel>
      <ScheduleForm managesMode={managesMode} />
    </BizPage>
  );
}

/**
 * Staff scheduling for JMS's own fleet and for partners JMS schedules on their behalf
 * (airlines, travel partners). Postgres runs the same activation gate as for operators.
 */
async function ScheduleForm({ managesMode }: { managesMode: (mode: string) => boolean }) {
  const db = adminDb();
  const [{ data: routes }, { data: terminals }, { data: vehicles }, { data: drivers }] = await Promise.all([
    db
      .from("transport_routes")
      .select("id,origin_terminal_id,destination_terminal_id,transport_services!inner(mode,crew_managed)")
      .eq("is_active", true),
    db.from("terminals").select("id,name"),
    db.from("vehicles").select("id,mode,registration,name,organizations(name)").eq("status", "approved"),
    db.from("transport_drivers").select("id,full_name,modes").eq("status", "approved"),
  ]);
  const name = new Map((terminals ?? []).map((t) => [t.id, t.name as string]));
  const mine = (routes ?? [])
    .map((r) => ({ ...r, svc: r.transport_services as unknown as { mode: string; crew_managed: boolean } }))
    .filter((r) => managesMode(r.svc.mode));
  if (!mine.length) return null;
  const modes = new Set(mine.map((r) => r.svc.mode));
  return (
    <Panel
      title="Schedule trips"
      description="For JMS's own fleet and partners JMS schedules for. Flights need the airline's flight number; a driver or captain is needed only where JMS assigns crew."
    >
      <ActionForm
        action={scheduleTrips}
        submitLabel="Schedule"
        resetOnSuccess
        fields={[
          {
            name: "routeId",
            label: "Route",
            type: "select",
            required: true,
            wide: true,
            options: mine.map((r) => ({
              value: r.id,
              label: `${name.get(r.origin_terminal_id)} to ${name.get(r.destination_terminal_id)} (${r.svc.mode})`,
            })),
          },
          {
            name: "vehicleId",
            label: "Vehicle, vessel or aircraft",
            type: "select",
            required: true,
            options: (vehicles ?? [])
              .filter((v) => modes.has(v.mode))
              .map((v) => ({
                value: v.id,
                label: `${v.registration}${v.name ? ` ${v.name}` : ""} · ${(v.organizations as unknown as { name: string } | null)?.name ?? ""}`,
              })),
          },
          {
            name: "driverId",
            label: "Driver or captain (if JMS assigns crew)",
            type: "select",
            options: (drivers ?? [])
              .filter((d) => (d.modes as string[]).some((m) => modes.has(m)))
              .map((d) => ({ value: d.id, label: d.full_name })),
          },
          { name: "departureAt", label: "Departure (Lagos time)", type: "datetime-local", required: true },
          { name: "repeatDays", label: "Repeat daily for (days)", type: "number", defaultValue: 1 },
          { name: "externalRef", label: "Flight number or partner reference", placeholder: "e.g. XY123" },
        ]}
      />
    </Panel>
  );
}
