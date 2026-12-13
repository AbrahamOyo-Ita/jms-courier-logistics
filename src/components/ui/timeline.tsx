import * as React from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import { STATUS_META, isMilestone, type Milestone, type ShipmentStatus } from "@/lib/tracking/statuses";
import { StatusPill } from "@/components/ui/status-pill";

export type TimelineEvent = {
  id: string;
  status: ShipmentStatus;
  /** ISO timestamp. */
  occurredAt: string;
  /** City-level location for public views; full detail in portals. */
  location?: string;
  note?: string;
};

type TimelineProps = {
  /** Events, any order. Displayed newest first. */
  events: TimelineEvent[];
  /** Expected milestones for this shipment (see milestonesFor). Upcoming ones render greyed. */
  expected?: Milestone[];
  /** IANA time zone for display; defaults to Africa/Lagos (WAT). */
  timeZone?: string;
  className?: string;
};

function formatWhen(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-NG", {
    timeZone,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

/**
 * Tracking timeline. Events are append-only (A5 rule 4), so this is a pure view
 * of the event list: corrections appear as their own events with a note.
 */
function Timeline({ events, expected, timeZone = "Africa/Lagos", className }: TimelineProps) {
  const sorted = [...events].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const reached = new Set(events.map((e) => e.status));
  const upcoming = (expected ?? []).filter((m) => !reached.has(m)).reverse();

  return (
    <ol data-slot="timeline" aria-label="Tracking history" className={cn("relative flex flex-col", className)}>
      {upcoming.map((m) => (
        <li key={`upcoming-${m}`} className="relative flex gap-4 pb-6 last:pb-0">
          <Rail />
          <span
            aria-hidden
            className="relative z-10 mt-0.5 size-6 shrink-0 rounded-full border-2 border-dashed border-input bg-card"
          />
          <div className="flex flex-col gap-0.5 pt-0.5">
            <p className="text-sm font-medium text-muted-foreground">{STATUS_META[m].label}</p>
            <p className="text-xs text-muted-foreground">
              <span className="sr-only">Not yet reached. </span>Upcoming
            </p>
          </div>
        </li>
      ))}
      {sorted.map((event, i) => {
        const latest = i === 0;
        const exception = !isMilestone(event.status);
        return (
          <li key={event.id} className="relative flex gap-4 pb-6 last:pb-0" aria-current={latest ? "step" : undefined}>
            <Rail />
            <span
              aria-hidden
              className={cn(
                "relative z-10 mt-0.5 grid size-6 shrink-0 place-items-center rounded-full",
                exception
                  ? "bg-warning text-white"
                  : latest
                    ? "bg-primary text-primary-foreground"
                    : "bg-success text-white",
                latest && "ring-4 ring-primary/15",
              )}
            >
              {exception ? (
                <span className="text-xs font-bold">!</span>
              ) : (
                <Check className="size-3.5" strokeWidth={3} />
              )}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={event.status} size="sm" />
                <time dateTime={event.occurredAt} className="text-xs text-muted-foreground tabular-nums">
                  {formatWhen(event.occurredAt, timeZone)}
                </time>
              </div>
              {event.location ? <p className="text-sm font-medium">{event.location}</p> : null}
              <p className="text-sm text-muted-foreground">{event.note ?? STATUS_META[event.status].description}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Rail() {
  return <span aria-hidden className="absolute top-7 bottom-0 left-[11px] w-0.5 bg-border [li:last-child>&]:hidden" />;
}

export { Timeline };
