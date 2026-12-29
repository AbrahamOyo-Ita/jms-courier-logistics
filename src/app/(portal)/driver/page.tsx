import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Bus } from "lucide-react";

import { DashCard, DashHead, Quiet } from "@/components/dashboard/kit";
import { TripChip } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { displayStatus, isTripPhase } from "@/lib/transport/trip-status";
import { driverFor, signedInUser } from "@/server/transport/context";
import { driverTrips } from "@/server/transport/driver-queries";

export const metadata: Metadata = { title: "My trips" };

export default async function Page() {
  const user = await signedInUser();
  const driver = user ? await driverFor(user.id) : null;
  const trips = driver ? await driverTrips(driver.id) : [];
  const active = trips.filter((t) => !["completed", "cancelled"].includes(t.status));
  const done = trips.filter((t) => ["completed", "cancelled"].includes(t.status)).reverse();
  const [next, ...later] = active;
  const when = (t: (typeof trips)[number]) => (
    <>
      {tripDateTime(t.departure_at)}, {t.vehicles.make_model} {t.vehicles.registration}
    </>
  );
  const list = (items: typeof trips) => (
    <ul className="divide-y">
      {items.map((t) => (
        <li key={t.id}>
          <Link href={`/driver/trips/${t.id}`} className="group flex items-center justify-between gap-4 py-3.5">
            <span className="min-w-0">
              <span className="block truncate font-semibold group-hover:text-blue-700 dark:group-hover:text-highlight">
                {t.transport_routes.origin.name} to {t.transport_routes.destination.name}
              </span>
              <span className="block text-sm text-muted-foreground">{when(t)}</span>
            </span>
            <TripChip status={displayStatus(isTripPhase(t.status) ? t.status : "scheduled", t.is_delayed)} />
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-8">
      <DashHead
        title={driver ? `Welcome back, ${driver.full_name.split(" ")[0]}` : "Your trips"}
        description="Open a trip to see its passengers, start boarding and update its status."
      />
      {next ? (
        <Link
          href={`/driver/trips/${next.id}`}
          className="block rounded-[26px] ink-panel p-6 transition-[filter] hover:brightness-110"
        >
          <span className="flex items-center justify-between gap-3 border-b border-white/20 pb-3 text-sm font-semibold">
            Your next trip
            <TripChip status={displayStatus(isTripPhase(next.status) ? next.status : "scheduled", next.is_delayed)} />
          </span>
          <span className="mt-5 block font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {next.transport_routes.origin.name} to {next.transport_routes.destination.name}
          </span>
          <span className="mt-2 block text-sm text-white/85">{when(next)}</span>
          <span className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-gold-500 px-5 text-sm font-bold text-navy-950">
            Open trip {next.reference} <ArrowUpRight className="size-4" aria-hidden />
          </span>
        </Link>
      ) : (
        <DashCard title="Your next trip">
          <Quiet icon={Bus} title="No trips assigned">
            Your operator schedules trips for you. They show here as soon as they are created.
          </Quiet>
        </DashCard>
      )}
      {later.length ? <DashCard title="After that">{list(later)}</DashCard> : null}
      {done.length ? (
        <DashCard title="Recent trips" tone="tile">
          {list(done.slice(0, 10))}
        </DashCard>
      ) : null}
    </div>
  );
}
