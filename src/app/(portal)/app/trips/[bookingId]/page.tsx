import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, Luggage, Siren, Star, Ticket } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { CancelTicketButton, CaseForm, LuggageForm, RatingForm, TripLive } from "@/components/transport/booking-panels";
import { Chip, TripChip } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { formatMoney } from "@/lib/pricing/engine";
import { refundFor, type PolicyTier } from "@/lib/transport/fares";
import { TIMELINE, TRIP_STATUS_META, displayStatus, isTripPhase, progressIndex } from "@/lib/transport/trip-status";
import { qrSvg } from "@/server/content/qr";
import { tripLive } from "@/server/actions/transport-customer";
import { signedInUser } from "@/server/transport/context";
import { bookingForUser } from "@/server/transport/queries";

export const metadata: Metadata = { title: "Trip" };

type Terminal = { name: string; address: string; lat: number | null; lng: number | null; city_id: string };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ bookingId: string }>;
  searchParams: Promise<{ booked?: string }>;
}) {
  const [{ bookingId }, { booked }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(bookingId)) notFound();
  const user = await signedInUser();
  if (!user) notFound();
  const data = await bookingForUser(bookingId, user.id);
  if (!data) notFound();
  const { booking: b, trip, tickets, events, luggage, rating, cases, refunds } = data;
  const paidBack = refunds.filter((r) => r.status === "approved").reduce((n, r) => n + Number(r.amount_minor), 0);
  const awaiting = refunds.filter((r) => r.status === "pending").reduce((n, r) => n + Number(r.amount_minor), 0);
  const route = trip.transport_routes as { origin: Terminal; destination: Terminal };
  const phase = isTripPhase(trip.status) ? trip.status : "scheduled";
  const shown = displayStatus(phase, Boolean(trip.is_delayed));
  const hoursLeft = (new Date(trip.departure_at as string).getTime() - Date.now()) / 3600_000;
  const travelled = tickets.some((t) => t.status === "boarded");
  const live = await tripLive(bookingId);
  const currency = b.currency as "NGN" | "GHS";
  return (
    <BizPage
      icon={Ticket}
      eyebrow={`Booking ${b.reference}`}
      title={`${route.origin.name} → ${route.destination.name}`}
      description={`${tripDateTime(trip.departure_at as string)} · ${(trip.organizations as { name: string }).name} · ${(trip.vehicles as { make_model: string }).make_model}`}
      actions={
        <Link
          href={`/app/trips/${b.id}/receipt`}
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/20 px-4 text-sm font-semibold"
        >
          <Download className="size-4" aria-hidden /> Receipt
        </Link>
      }
    >
      {booked ? (
        <p role="status" className="rounded-2xl bg-green-50 p-4 text-sm font-semibold text-green-800">
          Booked and paid. Show each passenger&apos;s QR code when boarding. We&apos;ll notify you when boarding starts.
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel title="Journey" action={<TripChip status={shown} />}>
          {phase !== "cancelled" ? (
            <ol className="mb-5 flex flex-wrap gap-1.5" aria-label="Trip progress">
              {TIMELINE.map((p, i) => (
                <li
                  key={p}
                  aria-current={p === phase ? "step" : undefined}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${i <= progressIndex(phase) ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-500"}`}
                >
                  {TRIP_STATUS_META[p].label}
                </li>
              ))}
            </ol>
          ) : null}
          <TripLive bookingId={b.id} origin={route.origin} destination={route.destination} initial={live} />
          {events.length ? (
            <ol className="mt-4 space-y-2 border-l pl-4 text-sm">
              {[...events].reverse().map((e, i) => (
                <li key={i}>
                  <span className="font-semibold">
                    {TRIP_STATUS_META[e.status as keyof typeof TRIP_STATUS_META]?.label ?? e.status}
                  </span>{" "}
                  <span className="text-muted-foreground">{tripDateTime(e.created_at)}</span>
                  {e.note ? <span className="block text-muted-foreground">{e.note}</span> : null}
                </li>
              ))}
            </ol>
          ) : null}
        </Panel>

        <Panel title="Payment">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Fares</dt>
              <dd className="font-mono">{formatMoney(Number(b.fare_minor), currency)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Extra luggage ({(b.luggage_grams / 1000).toFixed(1)} kg)</dt>
              <dd className="font-mono">{formatMoney(Number(b.luggage_fee_minor), currency)}</dd>
            </div>
            {Number(b.service_charge_minor) ? (
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Service charges</dt>
                <dd className="font-mono">{formatMoney(Number(b.service_charge_minor), currency)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between border-t pt-2 font-bold">
              <dt>Paid from wallet</dt>
              <dd className="font-mono">{formatMoney(Number(b.total_minor), currency)}</dd>
            </div>
            {paidBack ? (
              <div className="flex justify-between text-green-700">
                <dt>Refunded to wallet</dt>
                <dd className="font-mono">{formatMoney(paidBack, currency)}</dd>
              </div>
            ) : null}
            {awaiting ? (
              <div className="flex justify-between text-amber-800">
                <dt>Refund awaiting JMS finance approval</dt>
                <dd className="font-mono">{formatMoney(awaiting, currency)}</dd>
              </div>
            ) : null}
            {refunds
              .filter((r) => r.status === "rejected")
              .map((r) => (
                <div key={r.id} className="text-xs text-red-700">
                  Refund {r.reference} not approved{r.decision_note ? `: ${r.decision_note}` : ""}. Contact support if
                  you disagree.
                </div>
              ))}
            {Number(b.fees_minor) ? (
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Cancellation fees</dt>
                <dd className="font-mono">{formatMoney(Number(b.fees_minor), currency)}</dd>
              </div>
            ) : null}
          </dl>
        </Panel>
      </div>

      <Panel
        title="Tickets"
        description="Each passenger shows their own QR code. It works without a signal once this page has loaded."
      >
        <ul className="grid gap-4 md:grid-cols-2">
          {tickets.map((t) => {
            const refund = refundFor(Number(t.fare_minor), b.cancellation_policy as PolicyTier[], hoursLeft);
            return (
              <li key={t.id} className={`rounded-2xl border p-4 ${t.status === "cancelled" ? "opacity-60" : ""}`}>
                <div className="flex gap-4">
                  {t.status === "valid" || t.status === "boarded" ? (
                    <div
                      className="size-32 shrink-0 rounded-xl border bg-white p-2 [&_svg]:size-full"
                      role="img"
                      aria-label={`QR code for ticket ${t.reference}`}
                      dangerouslySetInnerHTML={{ __html: qrSvg(t.reference) }}
                    />
                  ) : null}
                  <div className="min-w-0 text-sm">
                    <p className="font-mono text-base font-bold">{t.reference}</p>
                    <p className="mt-1 font-semibold">{t.passenger_name}</p>
                    <p className="text-muted-foreground">
                      Seat {t.seat_label} · {t.passenger_type}
                    </p>
                    <p className="mt-2">
                      <Chip
                        tone={
                          t.status === "boarded"
                            ? "success"
                            : t.status === "cancelled" || t.status === "no_show"
                              ? "danger"
                              : "info"
                        }
                      >
                        {t.status.replace("_", " ")}
                      </Chip>
                    </p>
                  </div>
                </div>
                {t.status === "valid" && ["scheduled", "boarding"].includes(phase) ? (
                  <div className="mt-3 border-t pt-3">
                    <CancelTicketButton
                      ticketId={t.id}
                      refundText={
                        refund
                          ? `Cancelling now refunds ${formatMoney(refund.refundMinor, currency)} to your wallet (fee ${formatMoney(refund.feeMinor, currency)})${b.refund_approval === "auto" ? "" : " once JMS finance approves it"}.`
                          : "It's too close to departure for a refund."
                      }
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Luggage collection"
          description="Send heavy luggage separately with JMS logistics. It gets its own tracking number and payment."
        >
          {luggage.length ? (
            <ul className="mb-4 space-y-2 text-sm">
              {luggage.map((l) => {
                const ship = l.shipments as unknown as { tracking_id: string } | null;
                return (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
                    <span className="flex items-center gap-2">
                      <Luggage className="size-4" aria-hidden /> {(l.pieces as unknown[]).length} item(s)
                    </span>
                    {ship ? (
                      <Link
                        href={`/track/${ship.tracking_id}`}
                        className="font-mono font-semibold text-blue-700 dark:text-highlight underline"
                      >
                        {ship.tracking_id}
                      </Link>
                    ) : (
                      <Link href="/app/ship/new" className="font-semibold text-blue-700 dark:text-highlight underline">
                        Finish booking
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : null}
          {b.status !== "cancelled" ? (
            <LuggageForm
              bookingId={b.id}
              defaults={{
                name: user.name ?? "",
                phone: user.phone ?? "",
                originCity: route.origin.name,
                destinationCity: route.destination.name,
                countryCode: "NG",
              }}
            />
          ) : null}
        </Panel>

        <div className="space-y-4">
          {phase === "completed" && travelled ? (
            <Panel
              title="Rate your trip"
              description="Ratings go to JMS and the operator. Reviews are published after moderation."
            >
              <span className="sr-only">
                <Star aria-hidden />
              </span>
              <RatingForm bookingId={b.id} initial={rating as Record<string, number | string | null> | null} />
            </Panel>
          ) : null}
          <Panel
            title="Report a problem"
            description="Complaints and safety incidents go to the JMS transport team, who investigate every report."
          >
            {cases.length ? (
              <ul className="mb-4 space-y-2 text-sm">
                {cases.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/app/trips/cases/${c.id}`}
                      className="flex items-center justify-between gap-2 rounded-xl border p-3 hover:bg-slate-50"
                    >
                      <span className="flex items-center gap-2 font-mono font-semibold">
                        {c.kind === "safety_incident" ? <Siren className="size-4 text-red-700" aria-hidden /> : null}
                        {c.reference}
                      </span>
                      <Chip tone={c.status === "resolved" || c.status === "closed" ? "success" : "warning"}>
                        {c.status.replace("_", " ")}
                      </Chip>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
            <CaseForm bookingId={b.id} />
          </Panel>
        </div>
      </div>
    </BizPage>
  );
}
