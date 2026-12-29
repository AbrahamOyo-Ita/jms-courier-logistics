import Link from "next/link";
import {
  ArrowUpRight,
  Bus,
  Check,
  Globe2,
  MapPin,
  Package,
  PackageOpen,
  PackagePlus,
  Plane,
  Search,
  Ship,
  Truck,
  Weight,
} from "lucide-react";

import { cityLabel } from "@/components/dashboard/city";
import { DashAction, DashCard, DashHead, DashSection, Quiet, StatRail } from "@/components/dashboard/kit";
import { ShipmentTable, type ShipmentRow } from "@/components/dashboard/shipment-table";
import { tripDateTime } from "@/components/transport/format";
import { StatusPill } from "@/components/ui/status-pill";
import { CITIES } from "@/lib/network/seed";
import { formatMoney } from "@/lib/pricing/engine";
import { isMilestone, isShipmentStatus, milestonesFor, STATUS_META } from "@/lib/tracking/statuses";
import { cn } from "@/lib/utils";

const MODES = [
  { mode: "road", label: "Road", icon: Bus, body: "Buses and cars" },
  { mode: "sea", label: "Sea", icon: Ship, body: "Boats and ferries" },
  { mode: "air", label: "Air", icon: Plane, body: "Partner flights" },
] as const;

const PACKAGES = [
  { href: "/app/ship/new", label: "Local delivery", icon: MapPin },
  { href: "/app/ship/new", label: "Interstate", icon: Truck },
  { href: "/app/ship/new", label: "Nationwide", icon: Package },
  { href: "/app/ship/new", label: "International", icon: Globe2 },
  { href: "/app/trips", label: "Heavy luggage collection", icon: Weight },
] as const;

export type NextTrip = { id: string; from: string; to: string; departureAt: string };

export type CustomerData = {
  /** null: could not be loaded. Never shown as zero. */
  active: number | null;
  delivered: number | null;
  recent: ShipmentRow[] | null;
  walletMinor: number | null;
  nextTrip: NextTrip | null;
};

export function CustomerDashboard({
  name,
  data,
  liveModes,
}: {
  name: string | null;
  /** null when nobody is signed in (dev preview). */
  data: CustomerData | null;
  liveModes: string[];
}) {
  const current = data?.recent?.find((s) => !["delivered", "cancelled", "returned_to_sender"].includes(s.status));
  return (
    <div className="mx-auto max-w-[1280px] space-y-6 pb-8">
      <DashHead
        title={name ? `Welcome back, ${name}` : "Welcome to JMS"}
        description="Send a package, follow it to the door, or book your next trip."
        actions={
          <>
            <DashAction href="/track" icon={Search}>
              Track a parcel
            </DashAction>
            <DashAction href="/app/ship/new" icon={PackagePlus} tone="primary">
              Send a package
            </DashAction>
          </>
        }
      />
      <StatRail
        stats={[
          {
            label: "Moving",
            value: data?.active ?? "–",
            note: "Parcels not yet delivered",
            href: "/app/shipments",
          },
          { label: "Delivered", value: data?.delivered ?? "–", note: "All your deliveries", href: "/app/shipments" },
          {
            label: "JMS wallet",
            value:
              data?.walletMinor == null ? (
                "–"
              ) : (
                <span className="text-2xl">{formatMoney(data.walletMinor, "NGN")}</span>
              ),
            note: "For trips and deliveries",
            href: "/app/wallet",
          },
        ]}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <DashCard
            title="Your latest parcel"
            tone="tile"
            href={current ? `/app/shipments/${current.id}` : undefined}
            hrefLabel="Open this parcel"
          >
            {current ? (
              <ParcelProgress parcel={current} />
            ) : (
              <Quiet
                icon={PackageOpen}
                title={data && !data.recent ? "Your parcels didn't load" : "Nothing on the move"}
              >
                {data && !data.recent
                  ? "Refresh the page to try again."
                  : "Send a package and follow each step of its journey here."}
              </Quiet>
            )}
          </DashCard>
          <DashCard title="Send a package" href="/app/ship/new" hrefLabel="Start a new shipment" className="flex-1">
            <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {PACKAGES.map((p) => (
                <li key={p.label} className="max-sm:last:col-span-2">
                  <Link
                    href={p.href}
                    className="group flex h-full flex-col items-center gap-2.5 rounded-[20px] bg-tile px-2 py-4 text-center text-xs font-semibold transition-colors hover:bg-accent"
                  >
                    <span
                      aria-hidden
                      className="grid size-11 place-items-center rounded-full bg-canvas text-blue-700 dark:text-highlight"
                    >
                      <p.icon className="size-5" />
                    </span>
                    {p.label}
                  </Link>
                </li>
              ))}
            </ul>
          </DashCard>
        </div>

        <div className="relative pt-2.5">
          <span aria-hidden className="absolute inset-x-5 top-0 h-16 rounded-[24px] bg-mark-quiet/50" />
          <DashCard
            title="Book a ride"
            tone="ink"
            href="/app/trips"
            hrefLabel="Open my trips"
            className="relative h-full"
          >
            <div className="flex h-full flex-col">
              {data?.nextTrip ? (
                <Link
                  href={`/app/trips/${data.nextTrip.id}`}
                  className="mb-5 block rounded-[20px] bg-white/10 p-4 transition-colors hover:bg-white/15"
                >
                  <span className="text-xs text-white/80">
                    Your next trip, {tripDateTime(data.nextTrip.departureAt)}
                  </span>
                  <span className="mt-1 flex items-center justify-between gap-3 font-semibold">
                    {data.nextTrip.from} to {data.nextTrip.to}
                    <ArrowUpRight className="size-5 shrink-0" aria-hidden />
                  </span>
                </Link>
              ) : (
                <p className="mb-5 max-w-[34ch] font-display text-xl leading-snug font-bold">
                  Pick a seat, pay from your wallet and board with a QR ticket.
                </p>
              )}
              <ul className="space-y-1">
                {MODES.map((m) => {
                  const on = liveModes.includes(m.mode);
                  const row = (
                    <>
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-10 shrink-0 place-items-center rounded-full",
                          on ? "bg-white text-blue-800" : "bg-white/15",
                        )}
                      >
                        <m.icon className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{m.label}</span>
                        <span className="block text-xs text-white/80">{on ? m.body : "Coming soon"}</span>
                      </span>
                      {on ? <ArrowUpRight className="size-5" aria-hidden /> : null}
                    </>
                  );
                  return (
                    <li key={m.mode}>
                      {on ? (
                        <Link
                          href={`/app/ride?mode=${m.mode}`}
                          className="-mx-2 flex min-h-14 items-center gap-3 rounded-2xl px-2 transition-colors hover:bg-white/10"
                        >
                          {row}
                        </Link>
                      ) : (
                        <div className="-mx-2 flex min-h-14 items-center gap-3 px-2">{row}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <div className="mt-auto pt-6">
                <Link
                  href="/app/ride"
                  className="inline-flex h-11 items-center rounded-full bg-gold-500 px-5 text-sm font-bold text-navy-950 transition-colors hover:bg-gold-400"
                >
                  Find a trip
                </Link>
              </div>
            </div>
          </DashCard>
        </div>
      </div>
      {data?.recent?.length ? (
        <DashSection title="Your shipments">
          <DashCard title="Most recent" tone="tile" href="/app/shipments" hrefLabel="Open all shipments">
            <ShipmentTable rows={data.recent} base="/app/shipments" />
          </DashCard>
        </DashSection>
      ) : null}
    </div>
  );
}

const countryOf = (cityId: string) => CITIES.find((c) => c.id === cityId)?.countryCode;

/** The parcel's steps so far. An exception has no place on the line, so it gets words instead. */
function ParcelProgress({ parcel }: { parcel: ShipmentRow }) {
  const status = isShipmentStatus(parcel.status) ? parcel.status : null;
  const steps = milestonesFor({
    international: countryOf(parcel.origin_city_id) !== countryOf(parcel.destination_city_id),
  });
  const at = status && isMilestone(status) ? steps.indexOf(status) : -1;
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-xl font-bold tracking-tight">
            {cityLabel(parcel.origin_city_id)} to {cityLabel(parcel.destination_city_id)}
          </p>
          <p className="mt-0.5 font-mono text-xs text-muted-foreground">{parcel.tracking_id}</p>
        </div>
        {status ? <StatusPill status={status} /> : null}
      </div>
      {status ? <p className="mt-3 text-sm text-muted-foreground">{STATUS_META[status].description}</p> : null}
      {at >= 0 ? (
        <ol aria-label="Journey so far" className="mt-5 flex">
          {steps.map((step, i) => (
            <li
              key={step}
              aria-current={i === at ? "step" : undefined}
              className={cn(
                "relative flex justify-center",
                i === steps.length - 1 ? "flex-none" : "flex-1 justify-start",
              )}
            >
              {i < steps.length - 1 ? (
                <span
                  aria-hidden
                  className={cn("absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2", i < at ? "bg-mark" : "bg-border")}
                />
              ) : null}
              <span
                aria-hidden
                className={cn(
                  "relative grid place-items-center rounded-full",
                  i < at
                    ? "size-6 bg-mark text-white"
                    : i === at
                      ? "size-6 ink-panel ring-4 ring-gold-400"
                      : "size-6 border-2 border-border bg-canvas",
                )}
              >
                {i < at ? <Check className="size-3.5" /> : null}
              </span>
              <span className="sr-only">
                {STATUS_META[step].label}
                {i < at ? ", done" : i === at ? ", now" : ", to come"}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
