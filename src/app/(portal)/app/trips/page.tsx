import type { Metadata } from "next";
import Link from "next/link";
import { Ticket } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { Empty, TripChip } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { formatMoney } from "@/lib/pricing/engine";
import { displayStatus, isTripPhase } from "@/lib/transport/trip-status";
import { adminDb } from "@/server/db";
import { signedInUser } from "@/server/transport/context";

export const metadata: Metadata = { title: "My trips" };

type Row = {
  id: string;
  reference: string;
  status: string;
  total_minor: number;
  currency: "NGN" | "GHS";
  trips: {
    reference: string;
    departure_at: string;
    status: string;
    is_delayed: boolean;
    transport_routes: { origin: { name: string }; destination: { name: string } };
  };
};

export default async function Page() {
  const user = await signedInUser();
  const rows: Row[] = user
    ? (((
        await adminDb()
          .from("transport_bookings")
          .select(
            "id,reference,status,total_minor,currency,trips(reference,departure_at,status,is_delayed,transport_routes(origin:terminals!transport_routes_origin_terminal_id_fkey(name),destination:terminals!transport_routes_destination_terminal_id_fkey(name)))",
          )
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(100)
      ).data ?? []) as unknown as Row[])
    : [];
  const now = Date.now();
  const upcoming = rows.filter(
    (r) => r.status === "confirmed" && new Date(r.trips.departure_at).getTime() > now - 24 * 3600_000,
  );
  const past = rows.filter((r) => !upcoming.includes(r));
  const list = (items: Row[]) => (
    <ul className="divide-y">
      {items.map((r) => {
        const phase = isTripPhase(r.trips.status) ? r.trips.status : "scheduled";
        return (
          <li key={r.id}>
            <Link
              href={`/app/trips/${r.id}`}
              className="flex flex-wrap items-center gap-3 py-3 text-sm hover:bg-slate-50/60"
            >
              <span className="font-mono font-semibold">{r.reference}</span>
              <span className="min-w-0 flex-1 truncate">
                {r.trips.transport_routes.origin.name} → {r.trips.transport_routes.destination.name}
                <span className="block text-muted-foreground">{tripDateTime(r.trips.departure_at)}</span>
              </span>
              <span className="font-mono">{formatMoney(Number(r.total_minor), r.currency)}</span>
              {r.status === "cancelled" ? (
                <TripChip status="cancelled" />
              ) : (
                <TripChip status={displayStatus(phase, r.trips.is_delayed)} />
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
  return (
    <BizPage
      icon={Ticket}
      eyebrow="My trips"
      title="Tickets and journeys"
      description="Your QR tickets, live trip status, luggage collections and receipts."
      actions={
        <Link
          href="/app/ride"
          className="inline-flex h-11 items-center rounded-xl bg-gold-500 px-5 text-sm font-bold text-navy-950"
        >
          Book a ride
        </Link>
      }
    >
      <Panel title="Upcoming">
        {upcoming.length ? (
          list(upcoming)
        ) : (
          <Empty title="No upcoming trips" body="Book a seat and your QR ticket appears here, ready for boarding." />
        )}
      </Panel>
      {past.length ? <Panel title="Past and cancelled">{list(past)}</Panel> : null}
    </BizPage>
  );
}
