"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Armchair, Clock, Loader2, Luggage, ShieldCheck, Wallet } from "lucide-react";

import { formatMoney } from "@/lib/pricing/engine";
import { describePolicy, priceBooking, type PassengerType } from "@/lib/transport/fares";
import { ID_TYPES, ID_TYPE_LABEL } from "@/lib/transport/schemas";
import {
  confirmBooking,
  holdAnySeats,
  holdSeats,
  releaseHold,
  topUpPersonalWallet,
} from "@/server/actions/transport-customer";
import type { TripForBooking } from "@/server/transport/queries";
import { SelectField } from "@/components/ui/form-fields";
import { NumberInput } from "@/components/ui/number-input";

type Passenger = {
  seat: string;
  name: string;
  type: PassengerType;
  phone: string;
  idType: string;
  idLast4: string;
  emergencyName: string;
  emergencyPhone: string;
};

const input = "mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm";

/**
 * Seat selection and wallet checkout (Phase 11). Seats are held server-side for 10
 * minutes; the price shown here is recomputed by Postgres at payment, which is the only
 * place money moves. One idempotency key per hold makes a double tap charge once.
 * Services without a seat map (scheduled flights) take a passenger count and JMS
 * assigns the seats. Luggage allowance, charges and policy are shown before payment
 * (client decisions §5–§7).
 */
export function SeatCheckout({
  trip,
  balanceMinor,
  signedIn,
}: {
  trip: TripForBooking;
  balanceMinor: number;
  signedIn: boolean;
}) {
  const router = useRouter();
  const [selected, setSelected] = React.useState<string[]>(trip.hold?.seats ?? []);
  const [hold, setHold] = React.useState<{ id: string; expiresAt: string } | null>(
    trip.hold ? { id: trip.hold.id, expiresAt: trip.hold.expires_at } : null,
  );
  const [passengers, setPassengers] = React.useState<Passenger[]>([]);
  const [luggageKg, setLuggageKg] = React.useState(0);
  const [pieces, setPieces] = React.useState(0);
  const [terms, setTerms] = React.useState(false);
  const [whatsapp, setWhatsapp] = React.useState(false);
  const [pending, start] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const [shortfall, setShortfall] = React.useState<number | null>(null);
  const [count, setCount] = React.useState(Math.max(1, trip.hold?.seats.length ?? 1));
  const key = React.useMemo(() => (hold ? `book-${hold.id}` : ""), [hold]);
  const left = useCountdown(hold?.expiresAt);
  const fare = trip.fare!;

  React.useEffect(() => {
    setPassengers((prev) =>
      selected.map(
        (seat) =>
          prev.find((p) => p.seat === seat) ?? {
            seat,
            name: "",
            type: "adult",
            phone: "",
            idType: "",
            idLast4: "",
            emergencyName: "",
            emergencyPhone: "",
          },
      ),
    );
  }, [selected]);

  React.useEffect(() => {
    if (hold && left === 0) {
      setHold(null);
      setError("Your seat hold expired. Choose your seats again.");
      router.refresh();
    }
  }, [hold, left, router]);

  const price = priceBooking(
    fare,
    passengers.map((p) => p.type),
    Math.round(luggageKg * 1000),
    fare.charges,
  );
  const idMissing =
    trip.requiresPassengerId && passengers.some((p) => p.type !== "infant" && (!p.idType || p.idLast4.length !== 4));
  const rows = Math.max(...trip.seats.map((s) => s.row_no), 1);
  const cols = Math.max(...trip.seats.map((s) => s.col_no), 1);

  function toggle(label: string) {
    if (hold) return;
    setSelected((s) => (s.includes(label) ? s.filter((x) => x !== label) : s.length >= 10 ? s : [...s, label]));
  }

  function doHold() {
    setError(null);
    start(async () => {
      if (!trip.seatSelection) {
        const r = await holdAnySeats({ tripId: trip.id, count });
        if (!r.ok) {
          setError(r.message);
          if ("code" in r && r.code === "signin") router.push(`/login?next=/app/ride/${trip.id}`);
          return;
        }
        setSelected(r.seats);
        setHold({ id: r.holdId, expiresAt: r.expiresAt });
        return;
      }
      const r = await holdSeats({ tripId: trip.id, seats: selected });
      if (!r.ok) {
        setError(r.message);
        if (r.code === "signin") router.push(`/login?next=/app/ride/${trip.id}`);
        router.refresh();
        return;
      }
      setHold({ id: r.holdId, expiresAt: r.expiresAt });
    });
  }

  function change() {
    if (!hold) return;
    const id = hold.id;
    setHold(null);
    start(async () => {
      await releaseHold(id);
      router.refresh();
    });
  }

  function pay() {
    if (!hold) return;
    setError(null);
    setShortfall(null);
    start(async () => {
      const r = await confirmBooking({
        holdId: hold.id,
        passengers,
        luggageKg,
        luggagePieces: pieces,
        idempotencyKey: key,
        termsAccepted: terms,
        whatsappOptIn: whatsapp,
      });
      if (r.ok) return router.push(`/app/trips/${r.bookingId}?booked=1`);
      setError(r.message);
      if ("shortfallMinor" in r) setShortfall(r.shortfallMinor);
      if ("code" in r && r.code === "hold_expired") setHold(null);
    });
  }

  function topUp() {
    if (!shortfall) return;
    start(async () => {
      const amount = Math.max(shortfall, 100_00);
      const r = await topUpPersonalWallet({
        amountMinor: Math.ceil(amount / 100) * 100,
        currency: fare.currency,
        returnTo: `/app/ride/${trip.id}`,
      });
      if (r.ok) window.location.assign(r.url);
      else setError(r.message);
    });
  }

  const set = (i: number, patch: Partial<Passenger>) =>
    setPassengers((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5">
        <section className="rounded-[24px] border bg-card p-5 shadow-sm sm:p-6" aria-labelledby="seats-h">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 id="seats-h" className="font-display text-lg font-bold">
              {trip.seatSelection ? "1. Choose your seats" : "1. Passengers"}
            </h3>
            {trip.seatSelection ? <Legend /> : null}
          </div>
          {!trip.seatSelection ? (
            <div className="flex flex-wrap items-end gap-3">
              <label className="block text-sm font-medium">
                How many passengers?
                <SelectField
                  value={count}
                  disabled={Boolean(hold)}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className={`${input} w-32`}
                >
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </SelectField>
              </label>
              <p className="max-w-md text-sm text-muted-foreground">
                Seats are assigned for you{trip.mode === "air" ? "; the airline may change them at check-in" : ""}.
              </p>
            </div>
          ) : (
            <div className="mx-auto w-fit rounded-[28px] border-2 border-slate-200 bg-slate-50 p-4">
              <div className="mb-3 flex justify-end pr-1 text-xs font-semibold text-muted-foreground">
                <span className="rounded-full border bg-white px-2 py-0.5">Front</span>
              </div>
              <div
                className="grid gap-2"
                style={{
                  gridTemplateColumns: `repeat(${cols}, 2.75rem)`,
                  gridTemplateRows: `repeat(${rows}, 2.75rem)`,
                }}
                role="group"
                aria-label="Seat map"
              >
                {trip.seats.map((s) => {
                  const mine = selected.includes(s.label);
                  const taken = !mine && s.state !== "available";
                  return (
                    <button
                      key={s.label}
                      type="button"
                      style={{ gridRow: s.row_no, gridColumn: s.col_no }}
                      disabled={taken || Boolean(hold)}
                      aria-pressed={mine}
                      aria-label={`Seat ${s.label}, ${mine ? "selected" : taken ? "taken" : "available"}`}
                      onClick={() => toggle(s.label)}
                      className={`grid place-items-center rounded-xl border text-xs font-bold transition-colors focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none ${
                        mine
                          ? "border-blue-700 bg-blue-700 text-white"
                          : taken
                            ? "cursor-not-allowed border-slate-200 bg-slate-200 text-slate-400"
                            : "bg-white hover:border-blue-500"
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {hold ? (
              <>
                <p
                  className="inline-flex items-center gap-2 rounded-full bg-gold-100 px-3 py-1.5 text-sm font-semibold text-navy-950"
                  role="timer"
                  aria-live="polite"
                >
                  <Clock className="size-4" aria-hidden />{" "}
                  {trip.seatSelection
                    ? `Seats ${selected.join(", ")}`
                    : `${selected.length} seat${selected.length === 1 ? "" : "s"}`}{" "}
                  held for {formatLeft(left)}
                </p>
                <button type="button" onClick={change} className="text-sm font-semibold text-blue-700 dark:text-highlight underline">
                  {trip.seatSelection ? "Change seats" : "Change"}
                </button>
              </>
            ) : signedIn ? (
              <button
                type="button"
                disabled={(trip.seatSelection && !selected.length) || pending}
                onClick={doHold}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50"
              >
                {pending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Armchair className="size-4" aria-hidden />
                )}
                {trip.seatSelection
                  ? `Hold ${selected.length || ""} seat${selected.length === 1 ? "" : "s"}`
                  : `Hold ${count} seat${count === 1 ? "" : "s"}`}
              </button>
            ) : (
              <Link
                href={`/login?next=/app/ride/${trip.id}`}
                className="inline-flex h-11 items-center rounded-xl bg-blue-700 px-5 text-sm font-bold text-white"
              >
                Sign in to book
              </Link>
            )}
          </div>
        </section>

        {hold ? (
          <section className="rounded-[24px] border bg-card p-5 shadow-sm sm:p-6" aria-labelledby="pax-h">
            <h3 id="pax-h" className="mb-1 font-display text-lg font-bold">
              2. Passengers
            </h3>
            <p className="mb-4 text-sm text-muted-foreground">
              Names must match the ID shown at boarding. Emergency contacts go on the passenger manifest, which only the
              crew and JMS can see.
            </p>
            <div className="space-y-5">
              {passengers.map((p, i) => (
                <fieldset key={p.seat} className="rounded-2xl border p-4">
                  <legend className="px-1 text-sm font-bold">Seat {p.seat}</legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-medium">
                      Full name
                      <input
                        required
                        value={p.name}
                        onChange={(e) => set(i, { name: e.target.value })}
                        autoComplete={i === 0 ? "name" : "off"}
                        className={input}
                      />
                    </label>
                    <label className="block text-sm font-medium">
                      Passenger type
                      <SelectField
                        value={p.type}
                        onChange={(e) => set(i, { type: e.target.value as PassengerType })}
                        className={input}
                      >
                        <option value="adult">Adult</option>
                        <option value="child">Child</option>
                        <option value="infant">Infant</option>
                      </SelectField>
                    </label>
                    <label className="block text-sm font-medium">
                      Phone (optional)
                      <input
                        type="tel"
                        value={p.phone}
                        placeholder="+234…"
                        onChange={(e) => set(i, { phone: e.target.value })}
                        className={input}
                      />
                    </label>
                    <div className="grid grid-cols-[1fr_7rem] gap-2">
                      <label className="block text-sm font-medium">
                        ID type{trip.requiresPassengerId && p.type !== "infant" ? " (required)" : ""}
                        <SelectField
                          value={p.idType}
                          required={trip.requiresPassengerId && p.type !== "infant"}
                          onChange={(e) => set(i, { idType: e.target.value })}
                          className={input}
                        >
                          <option value="">Choose…</option>
                          {ID_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {ID_TYPE_LABEL[t]}
                            </option>
                          ))}
                        </SelectField>
                      </label>
                      <label className="block text-sm font-medium">
                        Last 4
                        <input
                          value={p.idLast4}
                          maxLength={4}
                          onChange={(e) => set(i, { idLast4: e.target.value })}
                          className={`${input} font-mono`}
                        />
                      </label>
                    </div>
                    <label className="block text-sm font-medium">
                      Emergency contact name
                      <input
                        required
                        value={p.emergencyName}
                        onChange={(e) => set(i, { emergencyName: e.target.value })}
                        className={input}
                      />
                    </label>
                    <label className="block text-sm font-medium">
                      Emergency contact phone
                      <input
                        required
                        type="tel"
                        value={p.emergencyPhone}
                        placeholder="+234…"
                        onChange={(e) => set(i, { emergencyPhone: e.target.value })}
                        className={input}
                      />
                    </label>
                  </div>
                </fieldset>
              ))}
            </div>
            <h3 className="mt-6 mb-1 flex items-center gap-2 font-display text-lg font-bold">
              <Luggage className="size-5" aria-hidden /> 3. Luggage
            </h3>
            <p className="mb-3 text-sm text-muted-foreground">
              {price.freeLuggageKg} kg is included. Extra weight is{" "}
              {formatMoney(fare.excessLuggagePerKgMinor, fare.currency)} per kg
              {price.maxLuggageKg !== null ? `, up to ${price.maxLuggageKg} kg in total` : ""}. Heavy goods and
              commercial cargo travel as a separate{" "}
              <Link href="/app/ship/new" className="font-semibold text-blue-700 dark:text-highlight underline">
                cargo booking
              </Link>
              , not on your ticket.
            </p>
            {price.luggageOverLimit ? (
              <p role="alert" className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                That&apos;s more than this ticket carries. Reduce the weight, or book the rest as cargo: it gets its own
                JMS tracking number and payment.
              </p>
            ) : null}
            <div className="grid max-w-md grid-cols-2 gap-3">
              <label className="block text-sm font-medium">
                Total weight (kg)
                <NumberInput
                  min={0}
                  max={1000}
                  step="0.5"
                  value={luggageKg}
                  onChange={(e) => setLuggageKg(Math.max(0, Number(e.target.value) || 0))}
                  className={input}
                />
              </label>
              <label className="block text-sm font-medium">
                Pieces
                <NumberInput
                  min={0}
                  max={50}
                  value={pieces}
                  onChange={(e) => setPieces(Math.max(0, Math.round(Number(e.target.value) || 0)))}
                  className={input}
                />
              </label>
            </div>
          </section>
        ) : null}
      </div>

      <aside
        className="h-fit space-y-4 rounded-[24px] border bg-card p-5 shadow-sm lg:sticky lg:top-24"
        aria-label="Price summary"
      >
        <h3 className="font-display text-lg font-bold">Summary</h3>
        <dl className="space-y-2 text-sm">
          <Row
            label={`Fare (${passengers.length || selected.length} seat${selected.length === 1 ? "" : "s"})`}
            value={formatMoney(price.fareMinor, fare.currency)}
          />
          <Row
            label={`Extra luggage${price.excessKg ? ` (${price.excessKg} kg)` : ""}`}
            value={formatMoney(price.luggageFeeMinor, fare.currency)}
          />
          {price.serviceChargeLines.map((l) => (
            <Row key={l.label} label={l.label} value={formatMoney(l.amountMinor, fare.currency)} />
          ))}
          <div className="border-t pt-2">
            <Row label="Total" value={formatMoney(price.totalMinor, fare.currency)} strong />
          </div>
          <Row label="JMS wallet" value={formatMoney(balanceMinor, fare.currency)} />
        </dl>
        <div className="rounded-xl bg-slate-50 p-3 text-xs">
          <p className="flex items-center gap-1.5 font-semibold">
            <Luggage className="size-3.5" aria-hidden /> Luggage allowance
          </p>
          <p className="mt-1 text-muted-foreground">
            {fare.freeLuggageKg} kg per passenger included, then{" "}
            {formatMoney(fare.excessLuggagePerKgMinor, fare.currency)} per kg
            {fare.maxLuggageKgPerPassenger ? `, up to ${fare.maxLuggageKgPerPassenger} kg per passenger` : ""}.
          </p>
        </div>
        <details className="rounded-xl bg-slate-50 p-3 text-xs">
          <summary className="cursor-pointer font-semibold">Cancellation and refunds</summary>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-muted-foreground">
            {describePolicy(fare.policy).map((l) => (
              <li key={l}>{l}</li>
            ))}
            <li>If the operator cancels, you get a full refund.</li>
            <li>
              {fare.refundApproval === "auto"
                ? "Refunds go straight back to your JMS wallet."
                : "Refunds are checked by JMS finance, then paid to your JMS wallet."}
            </li>
            {fare.charges.some((c) => !c.refundable) ? (
              <li>
                {fare.charges
                  .filter((c) => !c.refundable)
                  .map((c) => c.label)
                  .join(", ")}{" "}
                {fare.charges.filter((c) => !c.refundable).length === 1 ? "is" : "are"} not refundable unless the
                operator cancels.
              </li>
            ) : null}
            {fare.policyNote ? <li>{fare.policyNote}</li> : null}
          </ul>
        </details>
        {hold ? (
          <>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={terms}
                onChange={(e) => setTerms(e.target.checked)}
                className="mt-0.5 size-4"
              />
              <span>
                I accept the{" "}
                <Link href="/legal/terms" className="font-semibold text-blue-700 dark:text-highlight underline">
                  terms of carriage
                </Link>{" "}
                and the cancellation policy.
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={whatsapp}
                onChange={(e) => setWhatsapp(e.target.checked)}
                className="mt-0.5 size-4"
              />
              <span>Send trip updates on WhatsApp where available.</span>
            </label>
            <button
              type="button"
              disabled={
                pending ||
                !terms ||
                price.luggageOverLimit ||
                idMissing ||
                passengers.some((p) => !p.name || !p.emergencyName || !p.emergencyPhone)
              }
              onClick={pay}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gold-500 px-5 text-sm font-bold text-navy-950 disabled:opacity-50"
            >
              {pending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Wallet className="size-4" aria-hidden />
              )}
              Pay {formatMoney(price.totalMinor, fare.currency)} from wallet
            </button>
          </>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        ) : null}
        {shortfall ? (
          <button
            type="button"
            onClick={topUp}
            disabled={pending}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-50"
          >
            Top up {formatMoney(Math.max(shortfall, 100_00), fare.currency)} by card or bank
          </button>
        ) : null}
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-green-700" aria-hidden /> Paid from your JMS wallet in one
          step. You&apos;re only charged once, even if you tap twice.
        </p>
      </aside>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className={strong ? "font-bold" : "text-muted-foreground"}>{label}</dt>
      <dd className={`font-mono tabular-nums ${strong ? "text-lg font-bold" : ""}`}>{value}</dd>
    </div>
  );
}

function Legend() {
  return (
    <ul className="flex gap-3 text-xs text-muted-foreground" aria-label="Seat legend">
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded border bg-white" aria-hidden /> Available
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded bg-blue-700" aria-hidden /> Yours
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded bg-slate-200" aria-hidden /> Taken
      </li>
    </ul>
  );
}

function useCountdown(expiresAt?: string): number | null {
  const [left, setLeft] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (!expiresAt) return setLeft(null);
    const tick = () => setLeft(Math.max(0, Math.round((new Date(expiresAt).getTime() - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [expiresAt]);
  return left;
}

function formatLeft(s: number | null): string {
  if (s === null) return "";
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
