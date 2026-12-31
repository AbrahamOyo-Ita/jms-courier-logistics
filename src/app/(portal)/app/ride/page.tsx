import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Bus, Clock, Plane, Ship, Star, Users } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { Empty, TripChip } from "@/components/transport/chips";
import { tripDate, tripTime } from "@/components/transport/format";
import { formatMoney } from "@/lib/pricing/engine";
import { MODE_META, isMode, type Mode } from "@/lib/transport/modes";
import { rideSearchSchema } from "@/lib/transport/schemas";
import { displayStatus } from "@/lib/transport/trip-status";
import { formatDuration } from "@/lib/transport/geo";
import { bookableTerminals, listServices, searchTrips } from "@/server/transport/queries";
import { DateField, SelectField } from "@/components/ui/form-fields";
import { NumberInput } from "@/components/ui/number-input";

export const metadata: Metadata = { title: "Book a ride" };

const ICON = { road: Bus, sea: Ship, air: Plane } as const;
const field = "mt-1 h-12 w-full rounded-xl border bg-background px-3 text-sm";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const mode: Mode = isMode(sp.mode) ? sp.mode : "road";
  const today = new Date(Date.now() + 3600_000).toISOString().slice(0, 10);
  const [services, terminals] = await Promise.all([listServices(), bookableTerminals(mode)]);
  const live = services.find((s) => s.mode === mode)?.status === "active";
  const q = rideSearchSchema.safeParse({
    mode,
    from: sp.from,
    to: sp.to,
    date: sp.date ?? today,
    passengers: sp.passengers ?? 1,
  });
  const results = q.success && live ? await searchTrips(q.data) : [];
  const cityOptions = (list: typeof terminals.origins) => {
    const cities = [...new Set(list.map((t) => t.city_id))];
    return cities.map((c) => ({ value: c, label: terminals.cityNames[c] ?? c }));
  };
  return (
    <BizPage
      icon={Bus}
      eyebrow="JMS Logistics & Transport"
      title="Where are you travelling?"
      description="Compare departures, choose your seat and pay from your JMS wallet. Your ticket is a QR code on your phone."
    >
      <nav aria-label="Travel mode" className="flex gap-2">
        {(["road", "sea", "air"] as const).map((m) => {
          const Icon = ICON[m];
          const on = services.find((s) => s.mode === m)?.status === "active";
          return (
            <Link
              key={m}
              href={`/app/ride?mode=${m}`}
              aria-current={m === mode ? "page" : undefined}
              className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold ${m === mode ? "border-blue-700 bg-blue-700 text-white" : "bg-card"}`}
            >
              <Icon className="size-4" aria-hidden /> {MODE_META[m].label}
              {!on ? <span className="text-xs font-normal opacity-80">· soon</span> : null}
            </Link>
          );
        })}
      </nav>

      {!live ? (
        <Panel>
          <Empty
            title={`${MODE_META[mode].label} travel isn't open yet`}
            body="JMS only opens a transport service once its licences, insurance and safety checks are complete. Check back soon, or send a package with JMS in the meantime."
          >
            <Link
              href="/app/ship/new"
              className="inline-flex h-11 items-center rounded-xl bg-blue-700 px-5 text-sm font-bold text-white"
            >
              Send a package
            </Link>
          </Empty>
        </Panel>
      ) : (
        <>
          <Panel>
            <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_12rem_8rem_auto]" action="/app/ride">
              <input type="hidden" name="mode" value={mode} />
              <label className="block text-sm font-medium">
                From
                <SelectField name="from" required defaultValue={sp.from ?? ""} className={field}>
                  <option value="">Choose a city</option>
                  {cityOptions(terminals.origins).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </SelectField>
              </label>
              <label className="block text-sm font-medium">
                To
                <SelectField name="to" required defaultValue={sp.to ?? ""} className={field}>
                  <option value="">Choose a city</option>
                  {cityOptions(terminals.destinations).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </SelectField>
              </label>
              <label className="block text-sm font-medium">
                Date
                <DateField name="date" min={today} defaultValue={sp.date ?? today} required className="mt-1" />
              </label>
              <label className="block text-sm font-medium">
                Passengers
                <NumberInput
                  name="passengers"
                  min={1}
                  max={10}
                  defaultValue={sp.passengers ?? 1}
                  className={field}
                />
              </label>
              <button className="h-12 self-end rounded-xl bg-gold-500 px-6 text-sm font-bold text-navy-950">
                Search
              </button>
            </form>
          </Panel>

          {q.success ? (
            results.length ? (
              <ul className="space-y-3" aria-label="Departures">
                {results.map((t) => {
                  const enough = t.seats_left >= q.data.passengers;
                  return (
                    <li key={t.id} className="rounded-[24px] border bg-card p-5 shadow-sm">
                      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                        <div className="min-w-[14rem] flex-1">
                          <p className="flex items-center gap-3 font-display text-2xl font-bold tabular-nums">
                            {tripTime(t.departure_at)}{" "}
                            <ArrowRight className="size-4 text-muted-foreground" aria-hidden /> {tripTime(t.arrival_at)}
                          </p>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {t.origin.name} → {t.destination.name} · {tripDate(t.departure_at)}
                          </p>
                        </div>
                        <div className="text-sm">
                          <p className="font-semibold">{t.operator}</p>
                          <p className="text-muted-foreground">
                            {t.flightNumber && mode === "air" ? `Flight ${t.flightNumber} · ` : ""}
                            {t.vehicle.make_model} · {t.vehicle.kind}
                            {t.rating !== null ? (
                              <span className="ml-2 inline-flex items-center gap-1">
                                <Star className="size-3.5 fill-gold-400 text-gold-400" aria-hidden /> {t.rating}
                              </span>
                            ) : null}
                          </p>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          <p className="flex items-center gap-1.5">
                            <Clock className="size-4" aria-hidden />{" "}
                            {formatDuration(
                              Math.round(
                                (new Date(t.arrival_at).getTime() - new Date(t.departure_at).getTime()) / 60000,
                              ),
                            )}
                          </p>
                          <p className="flex items-center gap-1.5">
                            <Users className="size-4" aria-hidden /> {t.seats_left} seat{t.seats_left === 1 ? "" : "s"}{" "}
                            left
                          </p>
                        </div>
                        <div className="ml-auto flex items-center gap-4">
                          {t.is_delayed || t.status !== "scheduled" ? (
                            <TripChip status={displayStatus(t.status, t.is_delayed)} />
                          ) : null}
                          <p className="font-mono text-xl font-bold">
                            {formatMoney(t.fare!.adult_fare_minor, t.fare!.currency)}
                          </p>
                          {enough ? (
                            <Link
                              href={`/app/ride/${t.id}`}
                              className="inline-flex h-11 items-center rounded-xl bg-blue-700 px-5 text-sm font-bold text-white"
                            >
                              Choose seats
                            </Link>
                          ) : (
                            <span className="text-sm font-semibold text-muted-foreground">
                              {t.seats_left ? "Not enough seats" : "Full"}
                            </span>
                          )}
                        </div>
                      </div>
                      {t.vehicle.amenities.length || t.vehicle.has_gps ? (
                        <p className="mt-3 flex flex-wrap gap-2 text-xs">
                          {t.vehicle.has_gps ? (
                            <span className="rounded-full bg-green-50 px-2 py-0.5 font-semibold text-green-800">
                              Live tracking
                            </span>
                          ) : null}
                          {t.vehicle.amenities.map((a) => (
                            <span key={a} className="rounded-full bg-slate-100 px-2 py-0.5">
                              {a}
                            </span>
                          ))}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Panel>
                <Empty
                  title="No departures on this date"
                  body="Try another date, or check nearby cities. Operators add departures regularly."
                />
              </Panel>
            )
          ) : null}
        </>
      )}
    </BizPage>
  );
}
