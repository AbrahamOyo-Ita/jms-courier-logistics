import "server-only";

import type { Currency } from "@/lib/pricing/engine";
import type { PolicyTier, ServiceCharge } from "@/lib/transport/fares";
import type { TripPhase } from "@/lib/transport/trip-status";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

/**
 * Read models for transport screens. Writes never go through here. Everything returns
 * empty results when Supabase isn't configured, so pages show honest empty states in
 * dev preview instead of sample data (A5 rule 12).
 */
export type ServiceRow = {
  id: string;
  mode: string;
  country_code: string;
  name: string;
  status: string;
  status_note: string | null;
};

export async function listServices(): Promise<ServiceRow[]> {
  if (!adminConfigured()) return [];
  const { data } = await adminDb()
    .from("transport_services")
    .select("id,mode,country_code,name,status,status_note")
    .order("mode");
  return (data ?? []) as ServiceRow[];
}

export type Terminal = {
  id: string;
  mode: string;
  name: string;
  city_id: string;
  address: string;
  lat: number | null;
  lng: number | null;
  code: string | null;
};

/** Terminals on active routes of live services: what the search form offers. */
export async function bookableTerminals(
  mode: string,
): Promise<{ origins: Terminal[]; destinations: Terminal[]; cityNames: Record<string, string> }> {
  const empty = { origins: [], destinations: [], cityNames: {} };
  if (!adminConfigured()) return empty;
  const db = adminDb();
  const { data: routes } = await db
    .from("transport_routes")
    .select(
      "origin:terminals!transport_routes_origin_terminal_id_fkey(*),destination:terminals!transport_routes_destination_terminal_id_fkey(*),transport_services!inner(mode,status)",
    )
    .eq("is_active", true)
    .eq("transport_services.mode", mode)
    .eq("transport_services.status", "active");
  const o = new Map<string, Terminal>();
  const d = new Map<string, Terminal>();
  for (const r of routes ?? []) {
    const origin = r.origin as unknown as Terminal;
    const dest = r.destination as unknown as Terminal;
    o.set(origin.id, origin);
    d.set(dest.id, dest);
  }
  const ids = [...new Set([...o.values(), ...d.values()].map((t) => t.city_id))];
  const { data: cities } = ids.length ? await db.from("cities").select("id,name").in("id", ids) : { data: [] };
  return {
    origins: [...o.values()],
    destinations: [...d.values()],
    cityNames: Object.fromEntries((cities ?? []).map((c) => [c.id, c.name])),
  };
}

/** Booking terms resolved by Postgres from configuration (client decisions §4–§7). */
export type BookingTerms = {
  bookable: boolean;
  reason: string | null;
  seat_selection: boolean;
  requires_passenger_id: boolean;
  fare_rule_id: string | null;
  currency: Currency | null;
  adult_fare_minor: number | null;
  child_fare_bps: number | null;
  infant_fare_minor: number | null;
  free_luggage_kg: number | null;
  excess_luggage_per_kg_minor: number | null;
  max_luggage_kg_per_passenger: number | null;
  commission_bps: number | null;
  cancellation_policy: PolicyTier[];
  refund_approval: "manual" | "auto" | null;
  policy_note: string | null;
  service_charges: ServiceCharge[];
};

export async function bookingTerms(tripId: string): Promise<BookingTerms | null> {
  const { data, error } = await adminDb().rpc("trip_booking_terms", { p_trip: tripId });
  return error ? null : (data as BookingTerms);
}

export type TripResult = {
  id: string;
  reference: string;
  departure_at: string;
  arrival_at: string;
  status: TripPhase;
  is_delayed: boolean;
  seats_total: number;
  seats_left: number;
  operator: string;
  vehicle: { kind: string; make_model: string; amenities: string[]; has_gps: boolean };
  origin: Terminal;
  destination: Terminal;
  flightNumber: string | null;
  fare: { adult_fare_minor: number; currency: Currency; free_luggage_kg: number } | null;
  rating: number | null;
};

export async function searchTrips(q: { mode: string; from: string; to: string; date: string }): Promise<TripResult[]> {
  if (!adminConfigured()) return [];
  const db = adminDb();
  const start = new Date(`${q.date}T00:00:00+01:00`);
  const end = new Date(start.getTime() + 86_400_000);
  const from = new Date(Math.max(start.getTime(), Date.now() + 10 * 60_000));
  const { data: routes } = await db
    .from("transport_routes")
    .select(
      "id, origin:terminals!transport_routes_origin_terminal_id_fkey(*), destination:terminals!transport_routes_destination_terminal_id_fkey(*), transport_services!inner(mode,status)",
    )
    .eq("is_active", true)
    .eq("transport_services.mode", q.mode)
    .eq("transport_services.status", "active");
  const matching = (routes ?? []).filter((r) => {
    const o = r.origin as unknown as Terminal;
    const d = r.destination as unknown as Terminal;
    return (o.id === q.from || o.city_id === q.from) && (d.id === q.to || d.city_id === q.to);
  });
  if (!matching.length) return [];
  const { data: trips } = await db
    .from("trips")
    .select(
      "id,reference,route_id,operator_id,departure_at,arrival_at,status,is_delayed,seats_total,external_ref,vehicles(kind,make_model,amenities,has_gps),organizations(name)",
    )
    .in(
      "route_id",
      matching.map((r) => r.id),
    )
    .in("status", ["scheduled", "boarding"])
    .gte("departure_at", from.toISOString())
    .lt("departure_at", end.toISOString())
    .order("departure_at");
  if (!trips?.length) return [];
  const tripIds = trips.map((t) => t.id);
  const [{ data: seats }, terms, { data: ratings }] = await Promise.all([
    db.from("trip_seats").select("trip_id,state,hold_expires_at").in("trip_id", tripIds),
    // Only trips that pass the whole gate are listed: agreement, policy, fare, documents.
    Promise.all(trips.map(async (t) => [t.id, await bookingTerms(t.id)] as const)).then((x) => new Map(x)),
    db
      .from("trip_ratings")
      .select("operator_id,overall")
      .in("operator_id", [...new Set(trips.map((t) => t.operator_id))]),
  ]);
  const now = Date.now();
  const left = new Map<string, number>();
  for (const s of seats ?? [])
    if (s.state === "available" || (s.state === "held" && new Date(s.hold_expires_at).getTime() < now))
      left.set(s.trip_id, (left.get(s.trip_id) ?? 0) + 1);
  const ratingBy = new Map<string, number[]>();
  for (const r of ratings ?? []) ratingBy.set(r.operator_id, [...(ratingBy.get(r.operator_id) ?? []), r.overall]);
  return trips
    .map((t) => {
      const route = matching.find((r) => r.id === t.route_id)!;
      const term = terms.get(t.id);
      const rs = ratingBy.get(t.operator_id) ?? [];
      return {
        id: t.id,
        reference: t.reference,
        departure_at: t.departure_at,
        arrival_at: t.arrival_at,
        status: t.status,
        is_delayed: t.is_delayed,
        seats_total: t.seats_total,
        seats_left: left.get(t.id) ?? 0,
        operator: (t.organizations as unknown as { name: string }).name,
        vehicle: t.vehicles as unknown as TripResult["vehicle"],
        origin: route.origin as unknown as Terminal,
        destination: route.destination as unknown as Terminal,
        flightNumber: (t.external_ref as string | null) ?? null,
        fare:
          term?.bookable && term.currency
            ? {
                adult_fare_minor: Number(term.adult_fare_minor),
                currency: term.currency,
                free_luggage_kg: Number(term.free_luggage_kg),
              }
            : null,
        rating: rs.length ? Math.round((rs.reduce((a, b) => a + b, 0) / rs.length) * 10) / 10 : null,
      } satisfies TripResult;
    })
    .filter((t) => t.fare);
}

export type SeatState = {
  label: string;
  seat_class: string;
  row_no: number;
  col_no: number;
  state: "available" | "held" | "sold" | "blocked";
  mine: boolean;
};

export async function tripForBooking(tripId: string, userId: string | null) {
  if (!adminConfigured()) return null;
  const db = adminDb();
  const { data: t } = await db
    .from("trips")
    .select(
      "id,reference,route_id,operator_id,mode,departure_at,arrival_at,status,is_delayed,seats_total,external_ref,vehicles(kind,make_model,amenities,has_gps,name),organizations(name),transport_routes(duration_minutes,origin:terminals!transport_routes_origin_terminal_id_fkey(*),destination:terminals!transport_routes_destination_terminal_id_fkey(*),transport_services(status))",
    )
    .eq("id", tripId)
    .maybeSingle();
  if (!t) return null;
  const route = t.transport_routes as unknown as {
    duration_minutes: number;
    origin: Terminal;
    destination: Terminal;
    transport_services: { status: string };
  };
  const [{ data: seats }, terms, { data: hold }] = await Promise.all([
    db
      .from("trip_seats")
      .select("label,seat_class,row_no,col_no,state,hold_id,hold_expires_at")
      .eq("trip_id", tripId)
      .order("row_no")
      .order("col_no"),
    bookingTerms(tripId),
    userId
      ? db
          .from("seat_holds")
          .select("id,seats,expires_at")
          .eq("trip_id", tripId)
          .eq("user_id", userId)
          .eq("status", "active")
          .gt("expires_at", new Date().toISOString())
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const now = Date.now();
  return {
    id: t.id as string,
    reference: t.reference as string,
    mode: t.mode as string,
    departureAt: t.departure_at as string,
    arrivalAt: t.arrival_at as string,
    status: t.status as TripPhase,
    bookable: Boolean(terms?.bookable),
    notBookableReason: terms?.reason ?? null,
    seatSelection: terms?.seat_selection ?? true,
    requiresPassengerId: terms?.requires_passenger_id ?? false,
    flightNumber: (t.external_ref as string | null) ?? null,
    operator: (t.organizations as unknown as { name: string }).name,
    vehicle: t.vehicles as unknown as {
      kind: string;
      make_model: string;
      amenities: string[];
      has_gps: boolean;
      name: string | null;
    },
    origin: route.origin,
    destination: route.destination,
    durationMinutes: route.duration_minutes,
    hold: hold as { id: string; seats: string[]; expires_at: string } | null,
    seats: (seats ?? []).map((s) => ({
      label: s.label,
      seat_class: s.seat_class,
      row_no: s.row_no,
      col_no: s.col_no,
      state: s.state === "held" && new Date(s.hold_expires_at).getTime() < now ? "available" : s.state,
      mine: Boolean(hold && s.hold_id === (hold as { id: string }).id),
    })) as SeatState[],
    fare:
      terms?.fare_rule_id && terms.currency
        ? {
            currency: terms.currency,
            adultFareMinor: Number(terms.adult_fare_minor),
            childFareBps: Number(terms.child_fare_bps),
            infantFareMinor: Number(terms.infant_fare_minor),
            freeLuggageKg: Number(terms.free_luggage_kg),
            excessLuggagePerKgMinor: Number(terms.excess_luggage_per_kg_minor),
            maxLuggageKgPerPassenger:
              terms.max_luggage_kg_per_passenger === null ? null : Number(terms.max_luggage_kg_per_passenger),
            policy: terms.cancellation_policy ?? [],
            refundApproval: terms.refund_approval ?? "manual",
            policyNote: terms.policy_note,
            charges: terms.service_charges ?? [],
          }
        : null,
  };
}
export type TripForBooking = NonNullable<Awaited<ReturnType<typeof tripForBooking>>>;

export async function walletBalance(userId: string, currency: Currency = "NGN"): Promise<number> {
  if (!adminConfigured()) return 0;
  const db = adminDb();
  const { data: wallet } = await db
    .from("wallets")
    .select("id")
    .eq("user_id", userId)
    .eq("currency", currency)
    .maybeSingle();
  if (!wallet) return 0;
  const { data: account } = await db
    .from("ledger_accounts")
    .select("id")
    .eq("wallet_id", wallet.id)
    .eq("code", "balance")
    .maybeSingle();
  if (!account) return 0;
  const { data: entries } = await db.from("ledger_entries").select("amount_minor").eq("account_id", account.id);
  return (entries ?? []).reduce((s, e) => s + Number(e.amount_minor), 0);
}

export async function bookingForUser(bookingId: string, userId: string) {
  if (!adminConfigured()) return null;
  const db = adminDb();
  const { data: b } = await db
    .from("transport_bookings")
    .select(
      "*, trips(id,reference,mode,departure_at,arrival_at,status,is_delayed,delay_minutes,delay_reason,driver_id,vehicles(kind,make_model,registration,has_gps),organizations(name),transport_drivers(full_name),transport_routes(duration_minutes,origin:terminals!transport_routes_origin_terminal_id_fkey(*),destination:terminals!transport_routes_destination_terminal_id_fkey(*)))",
    )
    .eq("id", bookingId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!b) return null;
  const trip = b.trips as Record<string, unknown>;
  const [
    { data: tickets },
    { data: events },
    { data: luggage },
    { data: rating },
    { data: cases },
    { data: location },
    { data: refunds },
  ] = await Promise.all([
    db.from("tickets").select("*").eq("booking_id", bookingId).order("reference"),
    db
      .from("trip_events")
      .select("status,note,delay_minutes,created_at")
      .eq("trip_id", trip.id as string)
      .order("id"),
    db
      .from("luggage_requests")
      .select("id,status,shipment_id,pieces,created_at,shipments(tracking_id)")
      .eq("booking_id", bookingId)
      .order("created_at"),
    db.from("trip_ratings").select("*").eq("booking_id", bookingId).maybeSingle(),
    db
      .from("transport_cases")
      .select("id,reference,kind,status,created_at")
      .eq("booking_id", bookingId)
      .order("created_at", { ascending: false }),
    db
      .from("trip_locations")
      .select("lat,lng,speed_kmh,recorded_at")
      .eq("trip_id", trip.id as string)
      .order("recorded_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    db
      .from("transport_refunds")
      .select("id,reference,ticket_id,amount_minor,component,status,decision_note,created_at,decided_at")
      .eq("booking_id", bookingId)
      .order("created_at"),
  ]);
  return {
    booking: b,
    trip,
    tickets: tickets ?? [],
    events: events ?? [],
    luggage: luggage ?? [],
    rating,
    cases: cases ?? [],
    location,
    refunds: refunds ?? [],
  };
}
