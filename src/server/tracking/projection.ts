import { z } from "zod";

import { isShipmentStatus, type ShipmentStatus } from "@/lib/tracking/statuses";

/**
 * The public tracking projection (BUILD_PROMPT Phase 1B, /track/[trackingId]): status,
 * last event, city-level timeline and ETA only. No addresses, names, phone numbers,
 * rider details or proof-of-delivery media ever cross this boundary.
 *
 * Pure parsing lives here (no `server-only`) so it can be unit tested.
 */

const status = z.string().refine(isShipmentStatus, "unknown status") as unknown as z.ZodType<ShipmentStatus>;

const place = z.object({
  city: z.string().min(1).nullable().optional(),
  country: z.string().length(2).nullable().optional(),
});

const eventSchema = place.extend({
  status,
  occurred_at: z.string().min(1),
  /** Public, customer-facing note (for example the reason on a correction event). */
  note: z.string().nullable().optional(),
});

/** Row shape returned by the `get_public_tracking` RPC (Phase 3/4 creates it). */
export const publicTrackingRowSchema = z.object({
  tracking_id: z.string(),
  status,
  origin_city: z.string().nullable().optional(),
  origin_country: z.string().length(2),
  destination_city: z.string().nullable().optional(),
  destination_country: z.string().length(2),
  eta: z.string().nullable().optional(),
  events: z.array(eventSchema).default([]),
});

export type PublicTrackingEvent = {
  status: ShipmentStatus;
  city: string | null;
  country: string | null;
  occurredAt: string;
  note: string | null;
};

export type PublicTracking = {
  trackingId: string;
  status: ShipmentStatus;
  international: boolean;
  origin: { city: string | null; country: string };
  destination: { city: string | null; country: string };
  /** ISO date or timestamp, or null when no estimate exists. */
  eta: string | null;
  lastEvent: PublicTrackingEvent | null;
  /** Oldest first. */
  events: PublicTrackingEvent[];
};

/**
 * Maps an RPC row to the public projection. Returns null for anything malformed or for a
 * row whose ID does not match the one requested, so a bad payload can never render.
 */
export function toPublicTracking(row: unknown, requestedId: string): PublicTracking | null {
  const parsed = publicTrackingRowSchema.safeParse(row);
  if (!parsed.success || parsed.data.tracking_id !== requestedId) return null;
  const r = parsed.data;
  const events: PublicTrackingEvent[] = r.events
    .map((e) => ({
      status: e.status,
      city: e.city ?? null,
      country: e.country ?? null,
      occurredAt: e.occurred_at,
      note: e.note ?? null,
    }))
    .filter((e) => !Number.isNaN(Date.parse(e.occurredAt)))
    .sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));
  return {
    trackingId: r.tracking_id,
    status: r.status,
    international: r.origin_country !== r.destination_country,
    origin: { city: r.origin_city ?? null, country: r.origin_country },
    destination: { city: r.destination_city ?? null, country: r.destination_country },
    eta: r.eta && !Number.isNaN(Date.parse(r.eta)) ? r.eta : null,
    lastEvent: events.at(-1) ?? null,
    events,
  };
}
