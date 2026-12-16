import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bus, Clock, MapPin } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { Empty } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { SeatCheckout } from "@/components/transport/seat-checkout";
import { formatDuration } from "@/lib/transport/geo";
import { MODE_META, isMode } from "@/lib/transport/modes";
import { confirmWalletTopup, TOPUP_REFERENCE } from "@/server/payments/confirm";
import { signedInUser } from "@/server/transport/context";
import { tripForBooking, walletBalance } from "@/server/transport/queries";

export const metadata: Metadata = { title: "Choose your seats" };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ tripId: string }>;
  searchParams: Promise<{ topup?: string }>;
}) {
  const [{ tripId }, { topup }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(tripId)) notFound();
  const user = await signedInUser();
  let notice: string | null = null;
  if (topup && TOPUP_REFERENCE.test(topup))
    notice = (await confirmWalletTopup(topup).catch(() => false))
      ? "Top-up received. Your wallet is updated: finish your booking below."
      : "We're waiting for the payment provider to confirm your top-up. Reload in a minute.";
  const trip = await tripForBooking(tripId, user?.id ?? null);
  if (!trip) notFound();
  const balance = user && trip.fare ? await walletBalance(user.id, trip.fare.currency) : 0;
  const meta = MODE_META[isMode(trip.mode) ? trip.mode : "road"];
  return (
    <BizPage
      icon={Bus}
      eyebrow={`${meta.label} · ${trip.reference}`}
      title={`${trip.origin.name} → ${trip.destination.name}`}
      description={`${tripDateTime(trip.departureAt)} with ${trip.operator}${trip.flightNumber && trip.mode === "air" ? `, flight ${trip.flightNumber}` : ""}. ${trip.vehicle.make_model}${trip.vehicle.name ? ` “${trip.vehicle.name}”` : ""}.`}
    >
      {notice ? (
        <p role="status" className="rounded-2xl bg-blue-50 p-4 text-sm text-blue-900">
          {notice}
        </p>
      ) : null}
      <Panel>
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <MapPin className="size-4" aria-hidden /> Departs from
            </dt>
            <dd className="mt-1 font-semibold">{trip.origin.name}</dd>
            <dd className="text-muted-foreground">{trip.origin.address}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <MapPin className="size-4" aria-hidden /> Arrives at
            </dt>
            <dd className="mt-1 font-semibold">{trip.destination.name}</dd>
            <dd className="text-muted-foreground">{trip.destination.address}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <Clock className="size-4" aria-hidden /> Journey time
            </dt>
            <dd className="mt-1 font-semibold">About {formatDuration(trip.durationMinutes)}</dd>
            <dd className="text-muted-foreground">Arrive {tripDateTime(trip.arrivalAt)}</dd>
          </div>
        </dl>
      </Panel>
      {trip.bookable && trip.fare ? (
        <SeatCheckout trip={trip} balanceMinor={balance} signedIn={Boolean(user)} />
      ) : (
        <Panel>
          <Empty
            title="This departure isn't on sale"
            body={
              trip.notBookableReason === "closed"
                ? "This departure has left or closed for booking. Choose another departure."
                : "It isn't open for booking yet: JMS sells a departure only when the operator, route, fare and policy are fully approved. Choose another departure."
            }
          >
            <Link
              href="/app/ride"
              className="inline-flex h-11 items-center rounded-xl bg-blue-700 px-5 text-sm font-bold text-white"
            >
              Search again
            </Link>
          </Empty>
        </Panel>
      )}
    </BizPage>
  );
}
