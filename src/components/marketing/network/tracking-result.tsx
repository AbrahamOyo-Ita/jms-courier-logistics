import Link from "next/link";
import { CalendarClock, Check, LogIn, MapPin, PackageX, SearchX } from "lucide-react";

import { cn } from "@/lib/utils";
import { STATUS_META, isMilestone, milestonesFor, type Milestone } from "@/lib/tracking/statuses";
import type { PublicTracking } from "@/server/tracking/projection";
import { StatusPill } from "@/components/ui/status-pill";
import { Section } from "@/components/marketing/section";
import { Button } from "@/components/ui/button";

const COUNTRY_NAMES: Record<string, string> = { NG: "Nigeria", GH: "Ghana" };
const countryName = (code: string | null) => (code ? (COUNTRY_NAMES[code] ?? code) : null);

function place(city: string | null, country: string | null) {
  return [city, countryName(country)].filter(Boolean).join(", ") || null;
}

function formatWhen(iso: string) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(new Date(iso));
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-NG", { dateStyle: "full", timeZone: "Africa/Lagos" }).format(new Date(iso));
}

/** Index of the furthest milestone reached, from the event history. */
function reachedIndex(t: PublicTracking, stages: Milestone[]): number {
  let max = -1;
  for (const e of [...t.events.map((x) => x.status), t.status]) {
    if (isMilestone(e)) max = Math.max(max, stages.indexOf(e));
  }
  return max;
}

/** The public tracking result: status, last event, progress, city-level timeline and ETA. */
export function TrackingResult({ tracking, loginHref }: { tracking: PublicTracking; loginHref: string }) {
  const t = tracking;
  const stages = milestonesFor({ international: t.international });
  const reached = reachedIndex(t, stages);
  const exception = !isMilestone(t.status);
  const last = t.lastEvent;

  return (
    <Section id="result" labelledBy="result-heading" tone="white">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-12">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <p className="font-mono text-sm font-semibold text-blue-700">{t.trackingId}</p>
            <h2 id="result-heading" className="font-display text-3xl font-extrabold text-slate-900 md:text-4xl">
              {STATUS_META[t.status].label}
            </h2>
            <StatusPill status={t.status} />
            <p className="text-lg leading-relaxed text-slate-600">{STATUS_META[t.status].description}</p>
          </div>

          <dl className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1 rounded-2xl bg-slate-50 p-4">
              <dt className="text-sm text-slate-600">From</dt>
              <dd className="font-semibold text-slate-900">{place(t.origin.city, t.origin.country)}</dd>
            </div>
            <div className="flex flex-col gap-1 rounded-2xl bg-slate-50 p-4">
              <dt className="text-sm text-slate-600">To</dt>
              <dd className="font-semibold text-slate-900">{place(t.destination.city, t.destination.country)}</dd>
            </div>
            <div className="flex flex-col gap-1 rounded-2xl bg-slate-50 p-4">
              <dt className="flex items-center gap-1.5 text-sm text-slate-600">
                <CalendarClock aria-hidden className="size-4" /> Estimated delivery
              </dt>
              <dd className="font-semibold text-slate-900">
                {t.status === "delivered" ? "Delivered" : t.eta ? formatDate(t.eta) : "Not available yet"}
              </dd>
            </div>
            <div className="flex flex-col gap-1 rounded-2xl bg-slate-50 p-4">
              <dt className="flex items-center gap-1.5 text-sm text-slate-600">
                <MapPin aria-hidden className="size-4" /> Last update
              </dt>
              <dd className="font-semibold text-slate-900">
                {last ? (
                  <>
                    {place(last.city, last.country) ?? STATUS_META[last.status].label}
                    <span className="block text-sm font-normal text-slate-600">
                      <time dateTime={last.occurredAt}>{formatWhen(last.occurredAt)}</time> (WAT)
                    </span>
                  </>
                ) : (
                  "No scans yet"
                )}
              </dd>
            </div>
          </dl>

          <div className="flex flex-col gap-3 rounded-2xl border border-blue-500/20 bg-accent p-5">
            <p className="font-semibold text-slate-900">Are you the sender, receiver or merchant?</p>
            <p className="text-slate-700">
              Sign in to see addresses, the rider&apos;s contact while out for delivery and the proof of delivery photo.
            </p>
            <Button asChild variant="primary" className="w-fit">
              <Link href={loginHref}>
                <LogIn aria-hidden />
                Sign in for full detail
              </Link>
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-4">
            <h3 className="font-display text-xl font-bold text-slate-900">Progress</h3>
            <ol
              className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2"
              aria-label={`Progress: ${reached + 1} of ${stages.length} milestones reached`}
            >
              {stages.map((s, i) => {
                const done = i <= reached;
                const current = i === reached && !exception;
                return (
                  <li
                    key={s}
                    aria-current={current ? "step" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-2xl border px-4 py-3",
                      done ? "border-blue-500/25 bg-accent" : "border-slate-100 bg-white",
                      current && "ring-2 ring-blue-500",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold",
                        done ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-600",
                      )}
                    >
                      {done ? <Check className="size-4" /> : i + 1}
                    </span>
                    <span className={cn("text-sm font-medium", done ? "text-slate-900" : "text-slate-600")}>
                      {STATUS_META[s].label}
                      <span className="sr-only">{done ? ": reached" : ": not yet"}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="flex flex-col gap-4">
            <h3 className="font-display text-xl font-bold text-slate-900">Timeline</h3>
            {t.events.length === 0 ? (
              <p className="rounded-2xl bg-slate-50 p-5 text-slate-600">
                No scan events yet. The first event appears when the parcel is collected or dropped off.
              </p>
            ) : (
              <ol className="relative flex flex-col gap-6 border-l-2 border-slate-200 pl-7">
                {[...t.events].reverse().map((e, i) => (
                  <li key={`${e.occurredAt}-${e.status}-${i}`} className="relative flex flex-col gap-1.5">
                    <span
                      aria-hidden
                      className={cn(
                        "absolute top-1 -left-[37px] size-4 rounded-full border-4 border-white",
                        i === 0 ? "bg-blue-600" : "bg-slate-400",
                      )}
                    />
                    <StatusPill status={e.status} size="sm" />
                    <p className="font-semibold text-slate-900">
                      {place(e.city, e.country) ?? "Location not recorded"}
                    </p>
                    <p className="text-sm text-slate-600">
                      <time dateTime={e.occurredAt}>{formatWhen(e.occurredAt)}</time> (WAT)
                    </p>
                    {e.note ? <p className="text-sm text-slate-600">{e.note}</p> : null}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </Section>
  );
}

/** Shown for an invalid ID or a shipment we can't find. Never guesses. */
export function TrackingNotFound({ input, valid }: { input: string; valid: boolean }) {
  const Icon = valid ? PackageX : SearchX;
  return (
    <Section id="result" labelledBy="result-heading" tone="white">
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-6 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-gold-100 text-[#7a4300]">
          <Icon aria-hidden className="size-8" />
        </span>
        <h2 id="result-heading" className="font-display text-3xl font-extrabold text-slate-900 md:text-4xl">
          {valid ? "We couldn't find that shipment." : "That isn't a valid tracking ID."}
        </h2>
        <p className="font-mono text-base break-all text-slate-900">{input}</p>
        <p className="max-w-2xl text-lg leading-relaxed text-slate-600">
          {valid
            ? "The ID is in the right format, but no shipment matches it. Check the ID on your receipt, SMS or email and try again."
            : "JMS tracking IDs look like JMS-NG-NG-000431: JMS, the origin country, the destination country and six digits. Check for a missing digit or a mistyped letter."}
        </p>
        <ul className="grid w-full grid-cols-[minmax(0,1fr)] gap-3 text-left sm:grid-cols-3">
          {[
            { href: "#track-again", title: "Try again", body: "Re-enter the ID below." },
            { href: "/support", title: "Help centre", body: "Answers about tracking and delivery." },
            { href: "/contact", title: "Contact support", body: "Phone, email or the contact form." },
          ].map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="flex h-full flex-col gap-1 rounded-2xl border border-slate-100 bg-slate-50 p-4 outline-none hover:border-blue-500/40 focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <span className="font-semibold text-slate-900">{l.title}</span>
                <span className="text-sm text-slate-600">{l.body}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
