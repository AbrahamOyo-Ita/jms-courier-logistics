/**
 * Trip status machine (Phase 12). Mirrors public.trip_next_statuses() in
 * supabase/migrations/20261223010000_transport_core.sql: change both together.
 * "Delayed" is a flag event: it keeps the current phase and adds minutes to the ETA.
 */
export const TRIP_PHASES = [
  "scheduled",
  "boarding",
  "boarding_completed",
  "departed",
  "in_transit",
  "arrived",
  "completed",
  "cancelled",
] as const;
export type TripPhase = (typeof TRIP_PHASES)[number];
export type TripEventStatus = TripPhase | "delayed";

const NEXT: Record<TripPhase, TripEventStatus[]> = {
  scheduled: ["boarding", "cancelled", "delayed"],
  boarding: ["boarding_completed", "cancelled", "delayed"],
  boarding_completed: ["departed", "cancelled", "delayed"],
  departed: ["in_transit", "arrived", "delayed"],
  in_transit: ["arrived", "delayed"],
  arrived: ["completed"],
  completed: [],
  cancelled: [],
};

export function nextStatuses(phase: TripPhase): TripEventStatus[] {
  return NEXT[phase];
}

export function canMove(phase: TripPhase, to: TripEventStatus): boolean {
  return NEXT[phase].includes(to);
}

export function isTripPhase(v: unknown): v is TripPhase {
  return typeof v === "string" && (TRIP_PHASES as readonly string[]).includes(v);
}

export const TRIP_STATUS_META: Record<
  TripEventStatus,
  { label: string; action: string; tone: "neutral" | "info" | "success" | "warning" | "danger" }
> = {
  scheduled: { label: "Scheduled", action: "Schedule", tone: "neutral" },
  boarding: { label: "Boarding", action: "Start boarding", tone: "info" },
  boarding_completed: { label: "Boarding completed", action: "Close boarding", tone: "info" },
  departed: { label: "Departed", action: "Depart", tone: "info" },
  in_transit: { label: "In transit", action: "Mark in transit", tone: "info" },
  arrived: { label: "Arrived", action: "Mark arrived", tone: "success" },
  completed: { label: "Completed", action: "Complete trip", tone: "success" },
  cancelled: { label: "Cancelled", action: "Cancel trip", tone: "danger" },
  delayed: { label: "Delayed", action: "Report a delay", tone: "warning" },
};

/** What a passenger sees: a delay shows as "Delayed" until the next phase. */
export function displayStatus(phase: TripPhase, isDelayed: boolean): TripEventStatus {
  return isDelayed && !["completed", "cancelled", "arrived"].includes(phase) ? "delayed" : phase;
}

/** The single forward action a driver taps next (cancel and delay are separate buttons). */
export function primaryNext(phase: TripPhase): TripPhase | null {
  const next = NEXT[phase].find((s) => s !== "cancelled" && s !== "delayed");
  return (next as TripPhase | undefined) ?? null;
}

/** Ordered progress for the passenger timeline. */
export const TIMELINE: TripPhase[] = [
  "scheduled",
  "boarding",
  "boarding_completed",
  "departed",
  "in_transit",
  "arrived",
  "completed",
];

export function progressIndex(phase: TripPhase): number {
  return phase === "cancelled" ? -1 : TIMELINE.indexOf(phase);
}

/**
 * Forward phases to record to get from `from` to `to` (a status feed may skip steps,
 * e.g. scheduled → in_transit). Null when `to` is behind `from` or unreachable.
 */
export function forwardPath(from: TripPhase, to: TripPhase): TripPhase[] | null {
  if (from === to) return [];
  if (to === "cancelled") return canMove(from, "cancelled") ? ["cancelled"] : null;
  const a = TIMELINE.indexOf(from);
  const b = TIMELINE.indexOf(to);
  if (a < 0 || b <= a) return null;
  return TIMELINE.slice(a + 1, b + 1);
}
