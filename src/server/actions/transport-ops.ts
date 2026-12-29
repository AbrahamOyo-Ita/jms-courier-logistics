"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  createTripSchema,
  documentMetaSchema,
  DOCUMENT_TYPES,
  driverApplicationSchema,
  fareRuleSchema,
  locationSchema,
  luggageTermsSchema,
  operatorApplicationSchema,
  tripEventSchema,
  vehicleSchema,
} from "@/lib/transport/schemas";
import { TRANSPORT_STAFF_ROLES } from "@/lib/auth/roles";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { adminDb } from "@/server/db";
import { consume, limitKey, overLimit, PUBLIC_FORM_LIMITS, tooManyMessage } from "@/server/security/rate-limit";
import { recordAudit } from "@/server/security/audit";
import { currentOperator, driverFor, operatorFor, rpcMessage, signedInUser } from "@/server/transport/context";

/**
 * Drivers and transport operators (Phases 10–12). Applications wait for JMS approval
 * (A5 rule 9). Scheduling, status changes and boarding call Postgres functions that
 * re-check eligibility and who may act; nothing here trusts the browser.
 */
type Result<T = object> = ({ ok: true; message?: string } & T) | { ok: false; message: string };
const fail = (message: string): { ok: false; message: string } => ({ ok: false, message });

// ------------------------------------------------------------------------------------
// Applications
// ------------------------------------------------------------------------------------
export async function applyAsOperator(input: unknown): Promise<Result<{ orgId: string }>> {
  const parsed = operatorApplicationSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the application.");
  const user = await signedInUser();
  if (!user) return fail("Sign in or create an account first.");
  const limit = await consume(limitKey("operator-apply", user.id), { max: 5, windowSeconds: 3600 });
  if (!limit.ok) return fail(tooManyMessage(limit.retryAfterSeconds));
  if (await operatorFor(user.id)) return fail("You already have a transport operator application.");
  const v = parsed.data;
  // Client decision §2: air is sold only through airlines and accredited travel partners.
  if (v.modes.includes("air") && v.partnerType === "operator")
    return fail("Flights are booked only through airlines and accredited travel partners. Choose your partner type.");
  if (v.partnerType !== "operator" && v.modes.some((m) => m !== "air"))
    return fail(
      "Airlines and travel partners apply for air only. Road and sea operators apply as transport operators.",
    );
  const db = adminDb();
  const { data: org, error } = await db
    .from("organizations")
    .insert({
      kind: "transport_operator",
      name: v.companyName,
      registration_number: v.registrationNumber,
      country_code: v.countryCode,
      address: v.address,
      status: "submitted",
      submitted_at: new Date().toISOString(),
      created_by: user.id,
    })
    .select("id")
    .single();
  if (error || !org) return fail("Could not save the application.");
  await db
    .from("organization_members")
    .insert({ organization_id: org.id, user_id: user.id, role: "transport_partner_admin" });
  const { error: profileError } = await db.from("transport_operators").insert({
    organization_id: org.id,
    modes: v.modes,
    partner_type: v.partnerType,
    operating_licence_number: v.operatingLicenceNumber,
    insurance_provider: v.insuranceProvider,
    insurance_policy_number: v.insurancePolicyNumber,
    insurance_expires_on: v.insuranceExpiresOn,
    contact: { name: v.contactName, phone: v.contactPhone, email: v.contactEmail },
    payout_bank_name: v.payoutBankName,
    payout_account_number: v.payoutAccountNumber,
    payout_account_name: v.payoutAccountName,
  });
  if (profileError) {
    await db.from("organizations").delete().eq("id", org.id);
    return fail("Could not save the application.");
  }
  return { ok: true, orgId: org.id, message: "Application received. Upload your documents so JMS can review it." };
}

export async function applyAsDriver(input: unknown): Promise<Result<{ driverId: string }>> {
  const parsed = driverApplicationSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the application.");
  const user = await signedInUser();
  if (!user) return fail("Sign in or create an account first.");
  const over = await overLimit([limitKey("driver-apply", user.id), PUBLIC_FORM_LIMITS.applicationPerUser]);
  if (over) return fail(over);
  const v = parsed.data;
  const db = adminDb();
  if (await driverFor(user.id)) return fail("You already have a driver application.");
  if (v.operatorId) {
    const { data: op } = await db
      .from("organizations")
      .select("id")
      .eq("id", v.operatorId)
      .eq("kind", "transport_operator")
      .eq("status", "approved")
      .maybeSingle();
    if (!op) return fail("Choose an approved operator.");
  }
  const { data, error } = await db
    .from("transport_drivers")
    .insert({
      user_id: user.id,
      operator_id: v.operatorId || null,
      full_name: v.fullName,
      phone: v.phone,
      modes: v.modes,
      licence_number: v.licenceNumber,
      licence_class: v.licenceClass || null,
      licence_expires_on: v.licenceExpiresOn,
      emergency_contact_name: v.emergencyName,
      emergency_contact_phone: v.emergencyPhone,
      status: "submitted",
    })
    .select("id")
    .single();
  if (error || !data) return fail("Could not save the application.");
  return { ok: true, driverId: data.id, message: "Application received. Upload your licence and ID next." };
}

// ------------------------------------------------------------------------------------
// Documents (operator, vehicle or driver)
// ------------------------------------------------------------------------------------
async function canUploadFor(userId: string, subjectType: string, subjectId: string): Promise<boolean> {
  const db = adminDb();
  if (subjectType === "driver") {
    const { data } = await db.from("transport_drivers").select("user_id,operator_id").eq("id", subjectId).maybeSingle();
    if (!data) return false;
    if (data.user_id === userId) return true;
    const op = await operatorFor(userId);
    return Boolean(op && op.orgId === data.operator_id && op.isAdmin);
  }
  if (subjectType === "route") {
    // Route permits are held by JMS: the transport manager for the route's mode uploads them.
    const g = await requireStaffActor([...TRANSPORT_STAFF_ROLES]);
    if (!g.ok || g.actor.id !== userId) return false;
    const { data } = await db
      .from("transport_routes")
      .select("id,transport_services!inner(mode)")
      .eq("id", subjectId)
      .maybeSingle();
    const mode = (data?.transport_services as unknown as { mode: string } | undefined)?.mode;
    return Boolean(
      mode &&
      g.actor.roles.some((r) => r === "super_admin" || r === "transport_manager" || r === `${mode}_transport_manager`),
    );
  }
  const op = await operatorFor(userId);
  if (!op?.isAdmin) return false;
  if (subjectType === "operator") return op.orgId === subjectId;
  const { data } = await db.from("vehicles").select("operator_id").eq("id", subjectId).maybeSingle();
  return data?.operator_id === op.orgId;
}

export async function uploadTransportDocument(form: FormData): Promise<Result> {
  const parsed = documentMetaSchema.safeParse({
    subjectType: form.get("subjectType"),
    subjectId: form.get("subjectId"),
    kind: form.get("kind"),
    number: form.get("number") || undefined,
    expiresOn: form.get("expiresOn") || undefined,
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the document details.");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a file.");
  if (!(DOCUMENT_TYPES as readonly string[]).includes(file.type))
    return fail("Upload a photo (JPEG, PNG, WebP) or a PDF.");
  if (file.size > 10 * 1024 * 1024) return fail("Files must be under 10 MB.");
  const user = await signedInUser();
  if (!user) return fail("Sign in first.");
  const limit = await consume(limitKey("transport-doc", user.id), { max: 40, windowSeconds: 3600 });
  if (!limit.ok) return fail(tooManyMessage(limit.retryAfterSeconds));
  const v = parsed.data;
  if (!(await canUploadFor(user.id, v.subjectType, v.subjectId)))
    return fail("You can't upload documents for this record.");
  const db = adminDb();
  const { data: required } = await db
    .from("transport_required_documents")
    .select("expires")
    .eq("subject_type", v.subjectType)
    .eq("kind", v.kind)
    .limit(1)
    .maybeSingle();
  if (!required) return fail("Unknown document type.");
  if (required.expires && !v.expiresOn) return fail("Enter the expiry date shown on the document.");
  if (v.expiresOn && v.expiresOn < new Date().toISOString().slice(0, 10))
    return fail("This document has already expired. Upload the current one.");
  const ext = file.type === "application/pdf" ? "pdf" : file.type.split("/")[1];
  const path = `${v.subjectId}/${crypto.randomUUID()}.${ext}`;
  const { error: upErr } = await db.storage
    .from("transport-docs")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (upErr) return fail("Upload failed. Please try again.");
  const { error } = await db.from("transport_documents").insert({
    subject_type: v.subjectType,
    subject_id: v.subjectId,
    kind: v.kind,
    storage_path: path,
    content_type: file.type,
    size_bytes: file.size,
    number: v.number || null,
    expires_on: v.expiresOn || null,
    uploaded_by: user.id,
  });
  if (error) {
    await db.storage.from("transport-docs").remove([path]);
    return fail("Could not save the document.");
  }
  if (v.subjectType === "route") {
    const g = await requireStaffActor([...TRANSPORT_STAFF_ROLES]);
    if (g.ok)
      await recordAudit({
        actorId: g.actor.id,
        actorRoles: g.actor.roles,
        action: "transport_document.upload",
        entityType: "transport_route",
        entityId: v.subjectId,
        after: { kind: v.kind, number: v.number ?? null, expires_on: v.expiresOn || null },
      });
    revalidatePath("/admin/transport/network");
  }
  revalidatePath("/operator/company");
  revalidatePath("/driver/profile");
  return { ok: true, message: "Uploaded. JMS will review it shortly." };
}

// ------------------------------------------------------------------------------------
// Fleet, fares and trips (operator)
// ------------------------------------------------------------------------------------
export async function addVehicle(input: unknown): Promise<Result<{ vehicleId: string }>> {
  const parsed = vehicleSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the vehicle details.");
  const op = await currentOperator();
  if (!op?.isAdmin) return fail("Only an operator admin can add vehicles.");
  if (!op.modes.includes(parsed.data.mode)) return fail("Your operator licence doesn't cover this mode.");
  const v = parsed.data;
  const db = adminDb();
  const { data: layout } = await db.from("seat_layouts").select("mode").eq("id", v.seatLayoutId).maybeSingle();
  if (layout?.mode !== v.mode) return fail("Choose a seat layout for this mode.");
  const { data, error } = await db
    .from("vehicles")
    .insert({
      operator_id: op.orgId,
      mode: v.mode,
      kind: v.kind,
      make_model: v.makeModel,
      registration: v.registration,
      name: v.name || null,
      seat_layout_id: v.seatLayoutId,
      amenities: v.amenities,
      has_gps: v.hasGps,
      cargo_capacity_kg: v.cargoCapacityKg ?? null,
      status: "submitted",
    })
    .select("id")
    .single();
  if (error?.code === "23505") return fail("A vehicle with this registration is already listed.");
  if (error || !data) return fail("Could not add the vehicle.");
  revalidatePath("/operator/fleet");
  return { ok: true, vehicleId: data.id, message: "Vehicle added. Upload its papers for JMS to approve it." };
}

/**
 * Operators propose fares; they go live only after JMS confirms them (is_placeholder =
 * false). Commission and cancellation policy belong to JMS (the agreement), so a
 * proposal keeps whatever overrides JMS has set and never sets them itself.
 */
export async function proposeFareRule(input: unknown): Promise<Result> {
  const parsed = fareRuleSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the fare.");
  const op = await currentOperator();
  if (!op?.isAdmin || op.orgId !== parsed.data.operatorId) return fail("Only an operator admin can set fares.");
  const v = parsed.data;
  const db = adminDb();
  const { data: route } = await db
    .from("transport_routes")
    .select("id,transport_services!inner(mode)")
    .eq("id", v.routeId)
    .maybeSingle();
  const mode = (route?.transport_services as unknown as { mode: string } | undefined)?.mode;
  if (!mode || !op.modes.includes(mode)) return fail("Choose a route in a mode you operate.");
  const { error } = await db.from("fare_rules").upsert(
    {
      route_id: v.routeId,
      operator_id: op.orgId,
      seat_class: v.seatClass,
      currency: v.currency,
      adult_fare_minor: v.adultFareMinor,
      child_fare_bps: v.childFareBps,
      infant_fare_minor: v.infantFareMinor,
      free_luggage_kg: v.freeLuggageKg,
      excess_luggage_per_kg_minor: v.excessLuggagePerKgMinor,
      max_luggage_kg_per_passenger: v.maxLuggageKgPerPassenger ?? null,
      is_placeholder: true,
      updated_by: op.userId,
    },
    { onConflict: "route_id,operator_id,seat_class" },
  );
  if (error) return fail("Could not save the fare.");
  revalidatePath("/operator/fares");
  return { ok: true, message: "Fare sent to JMS for approval. Tickets go on sale once it's confirmed." };
}

/**
 * Client decision §6: operators set their own luggage allowance and excess charges.
 * These change what customers pay for luggage only, so the fare stays on sale; every
 * change is audited for JMS.
 */
export async function updateLuggageTerms(input: unknown): Promise<Result> {
  const parsed = luggageTermsSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the luggage terms.");
  const op = await currentOperator();
  if (!op?.isAdmin) return fail("Only an operator admin can change luggage charges.");
  const db = adminDb();
  const { data: before } = await db
    .from("fare_rules")
    .select("id,operator_id,free_luggage_kg,excess_luggage_per_kg_minor,max_luggage_kg_per_passenger")
    .eq("id", parsed.data.fareRuleId)
    .maybeSingle();
  if (!before || before.operator_id !== op.orgId) return fail("Fare not found.");
  const after = {
    free_luggage_kg: parsed.data.freeLuggageKg,
    excess_luggage_per_kg_minor: parsed.data.excessLuggagePerKgMinor,
    max_luggage_kg_per_passenger: parsed.data.maxLuggageKgPerPassenger ?? null,
    updated_by: op.userId,
  };
  const { error } = await db.from("fare_rules").update(after).eq("id", before.id);
  if (error) return fail("Could not save the luggage terms.");
  await recordAudit({
    actorId: op.userId,
    actorRoles: [op.role],
    action: "fare_rule.luggage_terms",
    entityType: "fare_rule",
    entityId: before.id,
    before,
    after,
  });
  revalidatePath("/operator/fares");
  return { ok: true, message: "Luggage terms updated. New bookings use them straight away." };
}

export async function scheduleTrips(input: unknown): Promise<Result<{ created: number }>> {
  const parsed = createTripSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the trip details.");
  const user = await signedInUser();
  if (!user) return fail("Sign in first.");
  const v = parsed.data;
  // datetime-local has no zone: read it as Lagos time (UTC+1 all year; trips are in Nigeria for now).
  const start = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(v.departureAt) ? v.departureAt : `${v.departureAt}+01:00`);
  if (Number.isNaN(start.getTime())) return fail("Choose a departure date and time.");
  const db = adminDb();
  let created = 0;
  const errors: string[] = [];
  for (let day = 0; day < v.repeatDays; day++) {
    const departure = new Date(start.getTime() + day * 86_400_000);
    const { error } = await db.rpc("create_trip", {
      p_route: v.routeId,
      p_vehicle: v.vehicleId,
      p_driver: v.driverId ?? null,
      p_departure: departure.toISOString(),
      p_actor: user.id,
      p_external_ref: v.externalRef || null,
    });
    if (error) errors.push(`${departure.toISOString().slice(0, 10)}: ${rpcMessage(error, "not scheduled")}`);
    else created++;
  }
  revalidatePath("/operator/trips");
  revalidatePath("/admin/transport/trips");
  if (created && user.roles.some((r) => (TRANSPORT_STAFF_ROLES as readonly string[]).includes(r)))
    await recordAudit({
      actorId: user.id,
      actorRoles: user.roles,
      action: "trip.schedule",
      entityType: "transport_route",
      entityId: v.routeId,
      before: null,
      after: { ...v, created },
    });
  if (!created) return fail(errors[0] ?? "No trips were scheduled.");
  return {
    ok: true,
    created,
    message: `${created} trip${created === 1 ? "" : "s"} scheduled.${errors.length ? ` Skipped: ${errors.join("; ")}` : ""}`,
  };
}

// ------------------------------------------------------------------------------------
// Running a trip (driver, operator staff, or transport managers)
// ------------------------------------------------------------------------------------
export async function updateTripStatus(input: unknown): Promise<Result> {
  const parsed = tripEventSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the update.");
  const user = await signedInUser();
  if (!user) return fail("Sign in first.");
  const db = adminDb();
  const { data: trip } = await db
    .from("trips")
    .select("id,driver_id,operator_id,status")
    .eq("id", parsed.data.tripId)
    .maybeSingle();
  if (!trip) return fail("Trip not found.");
  const driver = await driverFor(user.id);
  const isStaff = user.roles.some((r) => (TRANSPORT_STAFF_ROLES as readonly string[]).includes(r));
  const source = driver?.id === trip.driver_id ? "driver" : isStaff ? "staff" : "operator";
  const { error } = await db.rpc("record_trip_event", {
    p_trip: trip.id,
    p_status: parsed.data.status,
    p_actor: user.id,
    p_source: source,
    p_note: parsed.data.note ?? null,
    p_delay_minutes: parsed.data.delayMinutes ?? null,
    p_lat: parsed.data.lat ?? null,
    p_lng: parsed.data.lng ?? null,
  });
  if (error) return fail(rpcMessage(error, "Could not update the trip."));
  if (source === "staff")
    await recordAudit({
      actorId: user.id,
      actorRoles: user.roles,
      action: `trip.${parsed.data.status}`,
      entityType: "trip",
      entityId: trip.id,
      before: { status: trip.status },
      after: { status: parsed.data.status, note: parsed.data.note ?? null },
    });
  revalidatePath(`/driver/trips/${trip.id}`);
  revalidatePath("/operator/trips");
  return { ok: true, message: "Trip updated. Passengers are being notified." };
}

const BOARD_RESULT: Record<string, string> = {
  boarded: "Boarded",
  already_boarded: "Already boarded",
  wrong_trip: "This ticket is for a different trip",
  cancelled: "This ticket was cancelled",
  not_found: "Ticket not found",
  boarding_closed: "Boarding is closed for this trip",
};

export async function boardTicket(input: unknown): Promise<Result<{ result: string; seat?: string; name?: string }>> {
  const parsed = z.object({ tripId: z.uuid(), reference: z.string().trim().min(6).max(40) }).safeParse(input);
  if (!parsed.success) return fail("Scan a JMS ticket QR code.");
  const user = await signedInUser();
  if (!user) return fail("Sign in first.");
  const { data, error } = await adminDb().rpc("board_ticket", {
    p_trip: parsed.data.tripId,
    p_reference: parsed.data.reference,
    p_actor: user.id,
  });
  if (error) return fail(rpcMessage(error, "Could not check this ticket."));
  const r = data as { result: string; seat?: string; name?: string };
  revalidatePath(`/driver/trips/${parsed.data.tripId}`);
  return { ok: true, result: r.result, seat: r.seat, name: r.name, message: BOARD_RESULT[r.result] ?? r.result };
}

/** Live position while the driver app is open (A2: a PWA can't track in the background). */
export async function recordTripLocation(input: unknown): Promise<Result> {
  const parsed = locationSchema.safeParse(input);
  if (!parsed.success) return fail("Invalid location.");
  const user = await signedInUser();
  if (!user) return fail("Sign in first.");
  const driver = await driverFor(user.id);
  const db = adminDb();
  const { data: trip } = await db
    .from("trips")
    .select("id,driver_id,status")
    .eq("id", parsed.data.tripId)
    .maybeSingle();
  if (!trip || !driver || trip.driver_id !== driver.id) return fail("Only the trip's driver shares its location.");
  if (!["boarding", "boarding_completed", "departed", "in_transit"].includes(trip.status))
    return fail("Location sharing starts at boarding.");
  const limit = await consume(limitKey("trip-location", user.id), { max: 20, windowSeconds: 60 });
  if (!limit.ok) return { ok: true };
  const { error } = await db.from("trip_locations").insert({
    trip_id: trip.id,
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    heading: parsed.data.heading ?? null,
    speed_kmh: parsed.data.speedKmh ?? null,
    accuracy_m: parsed.data.accuracyM ?? null,
  });
  return error ? fail("Could not send the location.") : { ok: true };
}

/** The trip manifest for offline boarding: references only, cached by the driver app. */
export async function tripManifestRefs(
  tripId: string,
): Promise<{ reference: string; seat: string; name: string; status: string }[]> {
  if (!z.uuid().safeParse(tripId).success) return [];
  const user = await signedInUser();
  if (!user) return [];
  const driver = await driverFor(user.id);
  const db = adminDb();
  const { data: trip } = await db.from("trips").select("driver_id,operator_id").eq("id", tripId).maybeSingle();
  const op = await operatorFor(user.id);
  if (!trip || (driver?.id !== trip.driver_id && op?.orgId !== trip.operator_id)) return [];
  const { data } = await db
    .from("tickets")
    .select("reference,seat_label,passenger_name,status")
    .eq("trip_id", tripId)
    .neq("status", "cancelled");
  return (data ?? []).map((t) => ({
    reference: t.reference,
    seat: t.seat_label,
    name: t.passenger_name,
    status: t.status,
  }));
}

export async function operatorCaseResponse(input: unknown): Promise<Result> {
  const parsed = z.object({ caseId: z.uuid(), body: z.string().trim().min(5).max(4000) }).safeParse(input);
  if (!parsed.success) return fail("Write your response.");
  const op = await currentOperator();
  if (!op) return fail("Operator access required.");
  const db = adminDb();
  const { data: c } = await db
    .from("transport_cases")
    .select("id,status")
    .eq("id", parsed.data.caseId)
    .eq("operator_id", op.orgId)
    .maybeSingle();
  if (!c || ["resolved", "closed"].includes(c.status)) return fail("This case is closed.");
  await db
    .from("transport_case_events")
    .insert({ case_id: c.id, kind: "operator_response", body: parsed.data.body, actor_id: op.userId });
  revalidatePath(`/operator/cases`);
  return { ok: true, message: "Response sent to JMS." };
}
