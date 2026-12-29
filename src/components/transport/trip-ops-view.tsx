import Link from "next/link";
import { Phone, ScanLine, Users } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { Chip, TripChip } from "@/components/transport/chips";
import { CacheManifest, TripControls, TripLocationShare } from "@/components/transport/driver-trip";
import { tripDateTime } from "@/components/transport/format";
import { ID_TYPE_LABEL } from "@/lib/transport/schemas";
import { displayStatus, isTripPhase } from "@/lib/transport/trip-status";
import type { tripWithManifest } from "@/server/transport/driver-queries";

type Data = NonNullable<Awaited<ReturnType<typeof tripWithManifest>>>;

/** Trip controls and the confidential manifest, shared by the driver and operator portals. */
export function TripOpsView({ data, isDriver, scanHref }: { data: Data; isDriver: boolean; scanHref?: string }) {
  const { trip, tickets } = data;
  const phase = isTripPhase(trip.status) ? trip.status : "scheduled";
  const boarded = tickets.filter((t) => t.status === "boarded").length;
  return (
    <BizPage
      icon={Users}
      eyebrow={trip.reference}
      title={`${trip.transport_routes.origin.name} → ${trip.transport_routes.destination.name}`}
      description={`${tripDateTime(trip.departure_at)} · ${trip.vehicles.make_model} ${trip.vehicles.registration}`}
      actions={
        scanHref ? (
          <Link
            href={scanHref}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-gold-500 px-5 text-sm font-bold text-navy-950"
          >
            <ScanLine className="size-4" aria-hidden /> Scan tickets
          </Link>
        ) : undefined
      }
    >
      <CacheManifest
        tripId={trip.id}
        entries={tickets.map((t) => ({
          reference: t.reference,
          seat: t.seat_label,
          name: t.passenger_name,
          status: t.status,
        }))}
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="space-y-4">
          <Panel title="Status" action={<TripChip status={displayStatus(phase, trip.is_delayed)} />}>
            <TripControls tripId={trip.id} phase={phase} />
          </Panel>
          {isDriver ? (
            <Panel title="Live location">
              <TripLocationShare
                tripId={trip.id}
                active={["boarding", "boarding_completed", "departed", "in_transit"].includes(phase)}
              />
            </Panel>
          ) : null}
        </div>
        <Panel
          title={`Manifest · ${boarded}/${tickets.length} boarded`}
          description="Confidential: for the crew and JMS only. Saved on this phone for boarding without signal."
        >
          {tickets.length ? (
            <ul className="divide-y text-sm">
              {tickets.map((t) => (
                <li key={t.id} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                      <span className="mr-2 inline-grid size-8 place-items-center rounded-lg bg-slate-100 font-mono text-xs">
                        {t.seat_label}
                      </span>
                      {t.passenger_name}
                      <span className="ml-1 text-xs font-normal text-muted-foreground">({t.passenger_type})</span>
                    </span>
                    <Chip tone={t.status === "boarded" ? "success" : t.status === "no_show" ? "danger" : "neutral"}>
                      {t.status.replace("_", " ")}
                    </Chip>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t.reference}
                    {t.id_type ? ` · ${ID_TYPE_LABEL[t.id_type as keyof typeof ID_TYPE_LABEL]} ••${t.id_last4}` : ""}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-x-4 text-xs">
                    {t.passenger_phone ? (
                      <a
                        href={`tel:${t.passenger_phone}`}
                        className="inline-flex items-center gap-1 text-blue-700 dark:text-highlight underline"
                      >
                        <Phone className="size-3" aria-hidden /> Passenger
                      </a>
                    ) : null}
                    <a
                      href={`tel:${t.emergency_contact_phone}`}
                      className="inline-flex items-center gap-1 text-blue-700 dark:text-highlight underline"
                    >
                      <Phone className="size-3" aria-hidden /> Emergency: {t.emergency_contact_name}
                    </a>
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No passengers booked yet.</p>
          )}
        </Panel>
      </div>
    </BizPage>
  );
}
