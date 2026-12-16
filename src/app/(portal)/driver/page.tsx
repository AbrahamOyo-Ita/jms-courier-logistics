import type { Metadata } from "next";
import Link from "next/link";
import { Bus } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { Empty, TripChip } from "@/components/transport/chips";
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
  const list = (items: typeof trips) => (
    <ul className="space-y-3">
      {items.map((t) => (
        <li key={t.id}>
          <Link href={`/driver/trips/${t.id}`} className="block rounded-2xl border p-4 hover:border-blue-500">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono font-bold">{t.reference}</span>
              <TripChip status={displayStatus(isTripPhase(t.status) ? t.status : "scheduled", t.is_delayed)} />
            </div>
            <p className="mt-1 font-semibold">
              {t.transport_routes.origin.name} → {t.transport_routes.destination.name}
            </p>
            <p className="text-sm text-muted-foreground">
              {tripDateTime(t.departure_at)} · {t.vehicles.make_model} {t.vehicles.registration}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <BizPage
      icon={Bus}
      eyebrow="JMS Logistics & Transport · Driver"
      title={driver ? `Hello, ${driver.full_name.split(" ")[0]}` : "Your trips"}
      description="Open a trip to see the passenger manifest, start boarding and update its status."
    >
      <Panel title="Upcoming and in progress">
        {active.length ? (
          list(active)
        ) : (
          <Empty
            title="No trips assigned"
            body="Your operator schedules trips for you. They appear here as soon as they're created."
          />
        )}
      </Panel>
      {done.length ? <Panel title="Recent">{list(done.slice(0, 10))}</Panel> : null}
    </BizPage>
  );
}
