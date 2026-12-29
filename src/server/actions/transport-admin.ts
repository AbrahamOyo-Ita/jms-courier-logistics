"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { TRANSPORT_STAFF_ROLES, type Role } from "@/lib/auth/roles";
import {
  agreementSchema,
  cancellationPolicySchema,
  fareRuleSchema,
  integrationSchema,
  requiredDocumentSchema,
  serviceChargeSchema,
  serviceSettingsSchema,
  staffOperatorSchema,
  terminalSchema,
  transportRouteSchema,
} from "@/lib/transport/schemas";
import { canActivate } from "@/server/transport/integrations";
import { requireStaffActor, type StaffActor } from "@/lib/security/server/staff-guard";
import { adminDb } from "@/server/db";
import { recordAudit } from "@/server/security/audit";
import { queueTransportNotice } from "@/server/transport/notify";
import { rpcMessage } from "@/server/transport/context";

/**
 * JMS staff side of transport (PART D). Every change is checked against user_roles
 * (not only the session), scoped to the manager's mode, and written to the audit log
 * (A5 rule 11). The activation gate itself lives in Postgres.
 */
type Result = { ok: true; message: string } | { ok: false; message: string };
const fail = (message: string): Result => ({ ok: false, message });
const MANAGERS: Role[] = [...TRANSPORT_STAFF_ROLES];
const CASE_ROLES: Role[] = [...TRANSPORT_STAFF_ROLES, "support_agent"];
const FINANCE: Role[] = ["super_admin", "finance_officer"];

/** Roles whose authority covers every mode. */
const FINANCE_OR_MANAGERS_ALL = ["super_admin", "transport_manager", "finance_officer"] as const;

function managesMode(actor: StaffActor, mode: string): boolean {
  return actor.roles.some((r) => r === "super_admin" || r === "transport_manager" || r === `${mode}_transport_manager`);
}

async function guard(roles: Role[]) {
  const g = await requireStaffActor(roles);
  return g.ok
    ? { actor: g.actor }
    : { error: fail(g.result.status === "error" ? g.result.message : "You don't have access to do that.") };
}

async function audit(
  actor: StaffActor,
  action: string,
  entityType: string,
  entityId: string,
  before: unknown,
  after: unknown,
) {
  await recordAudit({ actorId: actor.id, actorRoles: actor.roles, action, entityType, entityId, before, after });
}

// ------------------------------------------------------------------------------------
// Services and the compliance checklist
// ------------------------------------------------------------------------------------
export async function setServiceStatus(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      serviceId: z.string(),
      status: z.enum(["draft", "pending_compliance", "active", "suspended"]),
      note: z.string().max(2000).optional(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("Choose a status.");
  const g = await guard(MANAGERS);
  if ("error" in g) return g.error!;
  const db = adminDb();
  const { data: before } = await db
    .from("transport_services")
    .select("*")
    .eq("id", parsed.data.serviceId)
    .maybeSingle();
  if (!before || !managesMode(g.actor, before.mode)) return fail("You don't manage this service.");
  const { data, error } = await db.rpc("set_transport_service_status", {
    p_service: parsed.data.serviceId,
    p_status: parsed.data.status,
    p_actor: g.actor.id,
    p_note: parsed.data.note ?? null,
  });
  if (error) return fail(rpcMessage(error, "Could not change the service."));
  if (data === "checklist_incomplete")
    return fail("Every required checklist item must be confirmed and signed off before the service goes live.");
  await audit(
    g.actor,
    `transport_service.${parsed.data.status}`,
    "transport_service",
    before.id,
    { status: before.status },
    { status: parsed.data.status, note: parsed.data.note },
  );
  revalidatePath("/admin/transport/services");
  return { ok: true, message: parsed.data.status === "active" ? "Service is live." : "Service updated." };
}

/** Confirm (or edit) a checklist item's wording once JMS has supplied the requirement. */
export async function saveComplianceItem(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      id: z.uuid().optional(),
      serviceId: z.string(),
      label: z.string().trim().min(3).max(200),
      description: z.string().trim().max(2000).optional(),
      required: z.boolean(),
      confirmed: z.boolean(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("Check the checklist item.");
  const g = await guard(MANAGERS);
  if ("error" in g) return g.error!;
  const db = adminDb();
  const { data: service } = await db
    .from("transport_services")
    .select("mode")
    .eq("id", parsed.data.serviceId)
    .maybeSingle();
  if (!service || !managesMode(g.actor, service.mode)) return fail("You don't manage this service.");
  const row = {
    service_id: parsed.data.serviceId,
    label: parsed.data.label,
    description: parsed.data.description || null,
    required: parsed.data.required,
    is_placeholder: !parsed.data.confirmed,
  };
  const before = parsed.data.id
    ? (await db.from("transport_compliance_items").select("*").eq("id", parsed.data.id).maybeSingle()).data
    : null;
  const { data, error } = parsed.data.id
    ? await db
        .from("transport_compliance_items")
        .update(row)
        .eq("id", parsed.data.id)
        .eq("service_id", parsed.data.serviceId)
        .select("id")
        .single()
    : await db
        .from("transport_compliance_items")
        .insert({ ...row, code: `custom_${crypto.randomUUID().slice(0, 8)}`, position: 100 })
        .select("id")
        .single();
  if (error || !data) return fail("Could not save the item.");
  await audit(g.actor, "transport_compliance.save", "transport_compliance_item", data.id, before, row);
  revalidatePath("/admin/transport/services");
  return { ok: true, message: "Checklist updated." };
}

export async function signOffComplianceItem(input: unknown): Promise<Result> {
  const parsed = z.object({ id: z.uuid(), evidence: z.string().trim().min(3).max(2000) }).safeParse(input);
  if (!parsed.success) return fail("Record the evidence you checked.");
  const g = await guard(MANAGERS);
  if ("error" in g) return g.error!;
  const { error } = await adminDb().rpc("sign_off_compliance_item", {
    p_item: parsed.data.id,
    p_actor: g.actor.id,
    p_note: parsed.data.evidence,
  });
  if (error) return fail(rpcMessage(error, "Could not sign off this item."));
  await audit(g.actor, "transport_compliance.sign_off", "transport_compliance_item", parsed.data.id, null, {
    evidence: parsed.data.evidence,
  });
  revalidatePath("/admin/transport/services");
  return { ok: true, message: "Signed off." };
}

// ------------------------------------------------------------------------------------
// Approvals: operators, drivers, vehicles, documents
// ------------------------------------------------------------------------------------
const decision = z.object({
  kind: z.enum(["operator", "driver", "vehicle"]),
  id: z.uuid(),
  status: z.enum(["approved", "rejected", "suspended", "submitted"]),
  note: z.string().trim().max(2000).optional(),
});

export async function reviewTransportParty(input: unknown): Promise<Result> {
  const parsed = decision.safeParse(input);
  if (!parsed.success) return fail("Choose a decision.");
  const g = await guard(MANAGERS);
  if ("error" in g) return g.error!;
  const v = parsed.data;
  if (v.status !== "approved" && !v.note) return fail("Give a reason the applicant can act on.");
  const db = adminDb();
  const table = v.kind === "operator" ? "organizations" : v.kind === "driver" ? "transport_drivers" : "vehicles";
  const { data: before } = await db.from(table).select("*").eq("id", v.id).maybeSingle();
  if (!before) return fail("Not found.");
  let modes: string[] = [];
  if (v.kind === "operator")
    modes =
      ((await db.from("transport_operators").select("modes").eq("organization_id", v.id).maybeSingle()).data
        ?.modes as string[]) ?? [];
  else if (v.kind === "driver") modes = before.modes;
  else modes = [before.mode];
  if (!modes.some((m) => managesMode(g.actor, m))) return fail("You don't manage this mode.");
  const patch = {
    status: v.status,
    review_note: v.note ?? null,
    reviewed_by: g.actor.id,
    reviewed_at: new Date().toISOString(),
  };
  const { error } = await db.from(table).update(patch).eq("id", v.id);
  if (error) return fail("Could not save the decision.");
  await audit(
    g.actor,
    `transport_${v.kind}.${v.status}`,
    `transport_${v.kind}`,
    v.id,
    { status: before.status },
    patch,
  );

  const recipients: string[] = [];
  if (v.kind === "driver") recipients.push(before.user_id);
  else {
    const orgId = v.kind === "operator" ? v.id : before.operator_id;
    const { data: members } = await db
      .from("organization_members")
      .select("user_id")
      .eq("organization_id", orgId)
      .eq("role", "transport_partner_admin");
    recipients.push(...(members ?? []).map((m) => m.user_id as string));
  }
  const what =
    v.kind === "vehicle"
      ? `Vehicle ${before.registration}`
      : v.kind === "driver"
        ? "Your driver application"
        : "Your operator application";
  for (const userId of recipients)
    await queueTransportNotice({
      userId,
      key: `review:${v.kind}:${v.id}:${v.status}:${Date.now()}`,
      kind: "review",
      title: `${what}: ${v.status}`,
      body:
        v.status === "approved"
          ? "Approved by JMS. You can start working once every document is current."
          : (v.note ?? "Updated by JMS."),
      href: v.kind === "driver" ? "/driver/profile" : "/operator/company",
      urgent: v.status === "suspended",
    });
  revalidatePath("/admin/transport/approvals");
  return { ok: true, message: `${v.kind[0]!.toUpperCase()}${v.kind.slice(1)} ${v.status}.` };
}

/** The modes an operator, driver or vehicle works in, for mode-scoped managers. */
async function subjectModes(type: string, id: string): Promise<string[]> {
  const db = adminDb();
  if (type === "vehicle") {
    const { data } = await db.from("vehicles").select("mode").eq("id", id).maybeSingle();
    return data ? [data.mode as string] : [];
  }
  const { data } =
    type === "operator"
      ? await db.from("transport_operators").select("modes").eq("organization_id", id).maybeSingle()
      : await db.from("transport_drivers").select("modes").eq("id", id).maybeSingle();
  return (data?.modes as string[] | undefined) ?? [];
}

export async function reviewTransportDocument(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      id: z.uuid(),
      status: z.enum(["accepted", "rejected"]),
      note: z.string().trim().max(1000).optional(),
      expiresOn: z.string().optional(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("Choose a decision.");
  const g = await guard(MANAGERS);
  if ("error" in g) return g.error!;
  if (parsed.data.status === "rejected" && !parsed.data.note) return fail("Say why the document was rejected.");
  const db = adminDb();
  const { data: doc } = await db.from("transport_documents").select("*").eq("id", parsed.data.id).maybeSingle();
  if (!doc) return fail("Document not found.");
  if (!(await subjectModes(doc.subject_type, doc.subject_id)).some((m) => managesMode(g.actor, m)))
    return fail("You don't manage this mode.");
  const expires = parsed.data.expiresOn || doc.expires_on;
  if (parsed.data.status === "accepted" && expires && expires < new Date().toISOString().slice(0, 10))
    return fail("This document has expired: reject it.");
  const patch = {
    status: parsed.data.status,
    review_note: parsed.data.note ?? null,
    expires_on: expires,
    reviewed_by: g.actor.id,
    reviewed_at: new Date().toISOString(),
  };
  await db.from("transport_documents").update(patch).eq("id", doc.id);
  await audit(
    g.actor,
    `transport_document.${parsed.data.status}`,
    "transport_document",
    doc.id,
    { status: doc.status, expires_on: doc.expires_on },
    patch,
  );
  revalidatePath("/admin/transport/approvals");
  return { ok: true, message: parsed.data.status === "accepted" ? "Document accepted." : "Document rejected." };
}

export async function transportDocumentUrl(id: string): Promise<string | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const g = await guard(CASE_ROLES);
  if ("error" in g) return null;
  const db = adminDb();
  const { data: doc } = await db.from("transport_documents").select("storage_path").eq("id", id).maybeSingle();
  if (!doc) return null;
  const { data } = await db.storage.from("transport-docs").createSignedUrl(doc.storage_path, 300);
  return data?.signedUrl ?? null;
}

// ------------------------------------------------------------------------------------
// Network: terminals, routes and fares
// ------------------------------------------------------------------------------------
export async function saveTerminal(input: unknown): Promise<Result> {
  const parsed = terminalSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the terminal.");
  const g = await guard(MANAGERS);
  if ("error" in g) return g.error!;
  if (!managesMode(g.actor, parsed.data.mode)) return fail("You don't manage this mode.");
  const v = parsed.data;
  const row = {
    mode: v.mode,
    name: v.name,
    city_id: v.cityId,
    address: v.address,
    lat: v.lat ?? null,
    lng: v.lng ?? null,
    code: v.code || null,
    hours: v.hours || null,
  };
  const { data, error } = await adminDb().from("terminals").insert(row).select("id").single();
  if (error || !data) return fail("Could not save the terminal.");
  await audit(g.actor, "terminal.create", "terminal", data.id, null, row);
  revalidatePath("/admin/transport/network");
  return { ok: true, message: "Terminal added." };
}

export async function saveTransportRoute(input: unknown): Promise<Result> {
  const parsed = transportRouteSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the route.");
  const g = await guard(MANAGERS);
  if ("error" in g) return g.error!;
  const v = parsed.data;
  const db = adminDb();
  const { data: service } = await db.from("transport_services").select("mode").eq("id", v.serviceId).maybeSingle();
  if (!service || !managesMode(g.actor, service.mode)) return fail("You don't manage this service.");
  const { data: terms } = await db
    .from("terminals")
    .select("id,mode")
    .in("id", [v.originTerminalId, v.destinationTerminalId]);
  if ((terms ?? []).length !== 2 || terms!.some((t) => t.mode !== service.mode))
    return fail("Both terminals must serve this mode.");
  const row = {
    service_id: v.serviceId,
    origin_terminal_id: v.originTerminalId,
    destination_terminal_id: v.destinationTerminalId,
    distance_km: v.distanceKm ?? null,
    duration_minutes: v.durationMinutes,
  };
  const { data, error } = await db.from("transport_routes").insert(row).select("id").single();
  if (error?.code === "23505") return fail("This route already exists.");
  if (error || !data) return fail("Could not save the route.");
  await audit(g.actor, "transport_route.create", "transport_route", data.id, null, row);
  revalidatePath("/admin/transport/network");
  return { ok: true, message: "Route added." };
}

export async function toggleTransportRoute(input: unknown): Promise<Result> {
  const parsed = z.object({ id: z.uuid(), active: z.boolean() }).safeParse(input);
  if (!parsed.success) return fail("Invalid route.");
  const g = await guard(MANAGERS);
  if ("error" in g) return g.error!;
  const db = adminDb();
  const { data: route } = await db
    .from("transport_routes")
    .select("id,transport_services!inner(mode)")
    .eq("id", parsed.data.id)
    .maybeSingle();
  const mode = (route?.transport_services as unknown as { mode: string } | undefined)?.mode;
  if (!mode || !managesMode(g.actor, mode)) return fail("You don't manage this route.");
  // Postgres refuses to open a route on a service that isn't live or without its permits.
  const { error } = await db
    .from("transport_routes")
    .update({ is_active: parsed.data.active, activated_by: parsed.data.active ? g.actor.id : undefined })
    .eq("id", parsed.data.id);
  if (error) return fail(rpcMessage(error, "Could not change the route."));
  await audit(
    g.actor,
    parsed.data.active ? "transport_route.activate" : "transport_route.deactivate",
    "transport_route",
    parsed.data.id,
    null,
    parsed.data,
  );
  revalidatePath("/admin/transport/network");
  return { ok: true, message: parsed.data.active ? "Route active." : "Route paused." };
}

/** Staff save or confirm a fare, including JMS's commission. `confirmed` puts it on sale. */
export async function saveFareRuleAsStaff(input: unknown): Promise<Result> {
  const parsed = fareRuleSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the fare.");
  const g = await guard(MANAGERS);
  if ("error" in g) return g.error!;
  const v = parsed.data;
  const db = adminDb();
  const { data: route } = await db
    .from("transport_routes")
    .select("id,transport_services!inner(mode)")
    .eq("id", v.routeId)
    .maybeSingle();
  const routeMode = (route?.transport_services as unknown as { mode: string } | undefined)?.mode;
  if (!routeMode) return fail("Route not found.");
  if (!managesMode(g.actor, routeMode)) return fail("You don't manage this mode.");
  const key = { route_id: v.routeId, operator_id: v.operatorId, seat_class: v.seatClass };
  const { data: before } = await db.from("fare_rules").select("*").match(key).maybeSingle();
  const row = {
    ...key,
    currency: v.currency,
    adult_fare_minor: v.adultFareMinor,
    child_fare_bps: v.childFareBps,
    infant_fare_minor: v.infantFareMinor,
    free_luggage_kg: v.freeLuggageKg,
    excess_luggage_per_kg_minor: v.excessLuggagePerKgMinor,
    max_luggage_kg_per_passenger: v.maxLuggageKgPerPassenger ?? null,
    // Overrides only: by default commission comes from the agreement and the policy from
    // the agreement or the jurisdiction (client decisions §5, §7).
    commission_bps: v.commissionBps ?? null,
    cancellation_policy_id: v.cancellationPolicyId ?? null,
    is_placeholder: !v.confirmed,
    is_active: true,
    updated_by: g.actor.id,
  };
  const { error } = await db.from("fare_rules").upsert(row, { onConflict: "route_id,operator_id,seat_class" });
  if (error) return fail("Could not save the fare.");
  await audit(
    g.actor,
    v.confirmed ? "fare_rule.confirm" : "fare_rule.save",
    "fare_rule",
    `${v.routeId}:${v.operatorId}:${v.seatClass}`,
    before,
    row,
  );
  revalidatePath("/admin/transport/network");
  return {
    ok: true,
    message: v.confirmed ? "Fare confirmed. Tickets can be sold at this price." : "Fare saved as a draft.",
  };
}

// ------------------------------------------------------------------------------------
// Complaints, incidents and reviews
// ------------------------------------------------------------------------------------
export async function advanceCase(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      caseId: z.uuid(),
      status: z.enum(["assigned", "investigating", "awaiting_response", "resolved", "closed"]),
      note: z.string().trim().max(4000).optional(),
      outcome: z
        .enum(["no_action", "warning", "retraining", "suspension", "refund", "referred_to_authorities"])
        .optional(),
      assignee: z.uuid().optional(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("Check the update.");
  const g = await guard(CASE_ROLES);
  if ("error" in g) return g.error!;
  const v = parsed.data;
  const db = adminDb();
  const { data: before } = await db
    .from("transport_cases")
    .select("status,outcome,assigned_to,operator_id,reference")
    .eq("id", v.caseId)
    .maybeSingle();
  if (!before) return fail("Case not found.");
  const { error } = await db.rpc("advance_transport_case", {
    p_case: v.caseId,
    p_status: v.status,
    p_actor: g.actor.id,
    p_note: v.note ?? null,
    p_outcome: v.outcome ?? null,
    p_assignee: v.status === "assigned" ? (v.assignee ?? g.actor.id) : null,
  });
  if (error) return fail(rpcMessage(error, "Could not update the case."));
  await audit(g.actor, `transport_case.${v.status}`, "transport_case", v.caseId, before, v);
  if (v.status === "awaiting_response" && before.operator_id) {
    const { data: members } = await db
      .from("organization_members")
      .select("user_id")
      .eq("organization_id", before.operator_id)
      .eq("role", "transport_partner_admin");
    for (const m of members ?? [])
      await queueTransportNotice({
        userId: m.user_id,
        key: `case:${v.caseId}:response:${Date.now()}`,
        kind: "case_response_needed",
        title: `JMS needs your response on ${before.reference}`,
        body: v.note ?? "Open the case to reply.",
        href: "/operator/cases",
      });
  }
  revalidatePath(`/admin/transport/cases/${v.caseId}`);
  return { ok: true, message: "Case updated." };
}

export async function addCaseNote(input: unknown): Promise<Result> {
  const parsed = z
    .object({ caseId: z.uuid(), body: z.string().trim().min(2).max(4000), toCustomer: z.boolean().default(false) })
    .safeParse(input);
  if (!parsed.success) return fail("Write a note.");
  const g = await guard(CASE_ROLES);
  if ("error" in g) return g.error!;
  const db = adminDb();
  const { data: c } = await db
    .from("transport_cases")
    .select("id,user_id,reference")
    .eq("id", parsed.data.caseId)
    .maybeSingle();
  if (!c) return fail("Case not found.");
  await db.from("transport_case_events").insert({
    case_id: c.id,
    kind: parsed.data.toCustomer ? "customer_message" : "note",
    body: parsed.data.body,
    actor_id: g.actor.id,
    visible_to_customer: parsed.data.toCustomer,
  });
  if (parsed.data.toCustomer)
    await queueTransportNotice({
      userId: c.user_id,
      key: `case:${c.id}:reply:${Date.now()}`,
      kind: "case_reply",
      title: `Reply on ${c.reference}`,
      body: parsed.data.body.slice(0, 300),
      href: `/app/trips/cases/${c.id}`,
    });
  await audit(
    g.actor,
    parsed.data.toCustomer ? "transport_case.reply" : "transport_case.note",
    "transport_case",
    c.id,
    null,
    { length: parsed.data.body.length },
  );
  revalidatePath(`/admin/transport/cases/${c.id}`);
  return { ok: true, message: parsed.data.toCustomer ? "Reply sent." : "Note added." };
}

export async function moderateRating(input: unknown): Promise<Result> {
  const parsed = z.object({ bookingId: z.uuid(), moderation: z.enum(["published", "hidden"]) }).safeParse(input);
  if (!parsed.success) return fail("Choose publish or hide.");
  const g = await guard(CASE_ROLES);
  if ("error" in g) return g.error!;
  await adminDb()
    .from("trip_ratings")
    .update({ moderation: parsed.data.moderation })
    .eq("booking_id", parsed.data.bookingId);
  await audit(
    g.actor,
    `trip_rating.${parsed.data.moderation}`,
    "trip_rating",
    parsed.data.bookingId,
    null,
    parsed.data,
  );
  revalidatePath("/admin/transport/ratings");
  return { ok: true, message: parsed.data.moderation === "published" ? "Review published." : "Review hidden." };
}

// ------------------------------------------------------------------------------------
// Settlements (two finance officers: one prepares, another approves)
// ------------------------------------------------------------------------------------
export async function createSettlement(input: unknown): Promise<Result> {
  const parsed = z.object({ operatorId: z.uuid(), currency: z.enum(["NGN", "GHS"]) }).safeParse(input);
  if (!parsed.success) return fail("Choose an operator.");
  const g = await guard(FINANCE);
  if ("error" in g) return g.error!;
  const { data, error } = await adminDb().rpc("create_operator_settlement", {
    p_operator: parsed.data.operatorId,
    p_currency: parsed.data.currency,
    p_actor: g.actor.id,
  });
  if (error) return fail(rpcMessage(error, "Could not prepare the statement."));
  if (!data) return fail("Nothing to settle: no completed trips since the last statement.");
  await audit(g.actor, "operator_settlement.create", "operator_settlement", data as string, null, parsed.data);
  revalidatePath("/admin/transport/finance");
  return { ok: true, message: "Statement prepared. Another finance officer must approve it." };
}

export async function advanceSettlement(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      id: z.uuid(),
      status: z.enum(["approved", "paid", "void"]),
      reference: z.string().trim().max(120).optional(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("Choose an action.");
  const g = await guard(FINANCE);
  if ("error" in g) return g.error!;
  const { error } = await adminDb().rpc("advance_operator_settlement", {
    p_id: parsed.data.id,
    p_status: parsed.data.status,
    p_actor: g.actor.id,
    p_reference: parsed.data.reference ?? null,
  });
  if (error) return fail(rpcMessage(error, "Could not update the statement."));
  await audit(
    g.actor,
    `operator_settlement.${parsed.data.status}`,
    "operator_settlement",
    parsed.data.id,
    null,
    parsed.data,
  );
  revalidatePath("/admin/transport/finance");
  return { ok: true, message: `Statement ${parsed.data.status}.` };
}

/** Staff cancel one ticket with a full refund (service failure, duplicate, etc.). */
export async function staffRefundTicket(input: unknown): Promise<Result> {
  const parsed = z.object({ ticketId: z.uuid(), reason: z.string().trim().min(3).max(500) }).safeParse(input);
  if (!parsed.success) return fail("Give a reason.");
  const g = await guard([...MANAGERS, "support_agent", "finance_officer"]);
  if ("error" in g) return g.error!;
  const { data, error } = await adminDb().rpc("cancel_ticket", {
    p_ticket: parsed.data.ticketId,
    p_actor: g.actor.id,
    p_reason: parsed.data.reason,
    p_waive_fee: true,
  });
  if (error) return fail(rpcMessage(error, "Could not refund this ticket."));
  const r = data as { status: string };
  if (r.status !== "cancelled")
    return fail(r.status === "already_cancelled" ? "Already cancelled." : "This ticket can't be refunded now.");
  await audit(g.actor, "ticket.refund", "ticket", parsed.data.ticketId, null, { reason: parsed.data.reason });
  revalidatePath("/admin/transport/finance");
  return {
    ok: true,
    message:
      (data as { refund_approval?: string }).refund_approval === "auto"
        ? "Ticket cancelled and refunded in full to the wallet."
        : "Ticket cancelled. The full refund is in the finance approval queue.",
  };
}

// ------------------------------------------------------------------------------------
// Client decisions (15 Dec 2026, docs/TRANSPORT_DECISIONS.md): everything commercial
// and regulatory is configured here, never in code (§4).
// ------------------------------------------------------------------------------------
const COMMERCIAL: Role[] = [...TRANSPORT_STAFF_ROLES];
const FINANCE_OR_MANAGERS: Role[] = [...TRANSPORT_STAFF_ROLES, "finance_officer"];

/** §3, §4: a service per mode and jurisdiction, with its booking behaviour. */
export async function saveServiceSettings(input: unknown): Promise<Result> {
  const parsed = serviceSettingsSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the service.");
  const g = await guard(MANAGERS);
  if ("error" in g) return g.error!;
  const v = parsed.data;
  if (!managesMode(g.actor, v.mode)) return fail("You don't manage this mode.");
  const db = adminDb();
  const row = {
    name: v.name,
    seat_selection: v.seatSelection,
    crew_managed: v.crewManaged,
    requires_passenger_id: v.requiresPassengerId,
    allowed_partner_types: v.allowedPartnerTypes,
  };
  if (v.serviceId) {
    const { data: before } = await db.from("transport_services").select("*").eq("id", v.serviceId).maybeSingle();
    if (!before || before.mode !== v.mode) return fail("Service not found.");
    const { error } = await db.from("transport_services").update(row).eq("id", v.serviceId);
    if (error) return fail("Could not save the service.");
    await audit(g.actor, "transport_service.settings", "transport_service", v.serviceId, before, row);
  } else {
    const id = `${v.mode}_${v.countryCode.toLowerCase()}`;
    const { error } = await db
      .from("transport_services")
      .insert({ id, mode: v.mode, country_code: v.countryCode, ...row, status: "draft" });
    if (error?.code === "23505") return fail("This mode already has a service in that country.");
    if (error) return fail("Could not create the service.");
    // Start the new jurisdiction's checklist from the same mode's items, as unconfirmed
    // placeholders: the local regulator's requirements must be confirmed and signed off.
    const { data: template } = await db
      .from("transport_compliance_items")
      .select("code,label,description,required,position,transport_services!inner(mode)")
      .eq("transport_services.mode", v.mode);
    const seen = new Set<string>();
    const items = (template ?? [])
      .filter((t) => (seen.has(t.code) ? false : (seen.add(t.code), true)))
      .map((t) => ({
        service_id: id,
        code: t.code,
        label: t.label,
        description:
          `${(t.description ?? "").replace(/\s*\[PLACEHOLDER[^\]]*\]/g, "")} [PLACEHOLDER: confirm for ${v.countryCode}]`.trim(),
        required: t.required,
        position: t.position,
        is_placeholder: true,
      }));
    if (items.length) await db.from("transport_compliance_items").insert(items);
    await audit(g.actor, "transport_service.create", "transport_service", id, null, { ...row, country: v.countryCode });
  }
  revalidatePath("/admin/transport/services");
  return {
    ok: true,
    message: v.serviceId ? "Service updated." : "Service created as a draft. Confirm its checklist next.",
  };
}

/** §3: documents required per subject, mode, jurisdiction and partner type. */
export async function saveRequiredDocument(input: unknown): Promise<Result> {
  const parsed = requiredDocumentSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the requirement.");
  const g = await guard(MANAGERS);
  if ("error" in g) return g.error!;
  const v = parsed.data;
  if (!managesMode(g.actor, v.mode)) return fail("You don't manage this mode.");
  const db = adminDb();
  const row = {
    subject_type: v.subjectType,
    mode: v.mode,
    country_code: v.countryCode,
    kind: v.kind,
    label: v.label,
    expires: v.expires,
    applies_to: v.appliesTo.length ? v.appliesTo : null,
    is_active: v.isActive,
  };
  const before = v.id
    ? (await db.from("transport_required_documents").select("*").eq("id", v.id).maybeSingle()).data
    : null;
  const { error } = v.id
    ? await db.from("transport_required_documents").update(row).eq("id", v.id)
    : await db.from("transport_required_documents").insert(row);
  if (error?.code === "23505") return fail("That document is already required here.");
  if (error) return fail("Could not save the requirement.");
  await audit(g.actor, "transport_requirement.save", "transport_required_document", v.id ?? v.kind, before, row);
  revalidatePath("/admin/transport/services");
  return {
    ok: true,
    message: v.isActive
      ? "Requirement saved. Anyone missing it becomes ineligible until it is uploaded and accepted."
      : "Requirement retired.",
  };
}

/** §5: cancellation and refund policies. */
export async function saveCancellationPolicy(input: unknown): Promise<Result> {
  const parsed = cancellationPolicySchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the policy.");
  const g = await guard(COMMERCIAL);
  if ("error" in g) return g.error!;
  const v = parsed.data;
  if (v.mode && !managesMode(g.actor, v.mode)) return fail("You don't manage this mode.");
  if (!v.mode && !g.actor.roles.some((r) => r === "super_admin" || r === "transport_manager"))
    return fail("Only the transport manager can set an all-modes policy.");
  const db = adminDb();
  const row = {
    name: v.name,
    mode: v.mode || null,
    country_code: v.countryCode,
    tiers: [...v.tiers].sort((a, b) => b.min_hours - a.min_hours),
    refund_approval: v.refundApproval,
    regulation_note: v.regulationNote || null,
    is_default: v.isDefault,
    is_active: v.isActive,
    updated_by: g.actor.id,
  };
  const before = v.id
    ? (await db.from("transport_cancellation_policies").select("*").eq("id", v.id).maybeSingle()).data
    : null;
  if (v.isDefault)
    await db
      .from("transport_cancellation_policies")
      .update({ is_default: false })
      .eq("country_code", v.countryCode)
      .eq("is_default", true)
      .filter("mode", v.mode ? "eq" : "is", v.mode || null)
      .neq("id", v.id ?? "00000000-0000-0000-0000-000000000000");
  const { error } = v.id
    ? await db.from("transport_cancellation_policies").update(row).eq("id", v.id)
    : await db.from("transport_cancellation_policies").insert(row);
  if (error) return fail("Could not save the policy.");
  await audit(g.actor, "cancellation_policy.save", "cancellation_policy", v.id ?? v.name, before, row);
  revalidatePath("/admin/transport/commercial");
  return { ok: true, message: "Policy saved. It applies to new bookings; existing tickets keep their policy." };
}

/** §7: commission negotiated per operator and mode. Activating ends the previous agreement. */
export async function saveAgreement(input: unknown): Promise<Result> {
  const parsed = agreementSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the agreement.");
  const g = await guard(COMMERCIAL);
  if ("error" in g) return g.error!;
  const v = parsed.data;
  if (!managesMode(g.actor, v.mode)) return fail("You don't manage this mode.");
  const db = adminDb();
  const { data: op } = await db
    .from("transport_operators")
    .select("organization_id,modes")
    .eq("organization_id", v.operatorId)
    .maybeSingle();
  if (!op || !(op.modes as string[]).includes(v.mode)) return fail("This operator doesn't run that mode.");
  const row = {
    operator_id: v.operatorId,
    mode: v.mode,
    commission_bps: v.commissionBps,
    cancellation_policy_id: v.cancellationPolicyId ?? null,
    effective_from: v.effectiveFrom,
    ends_on: v.endsOn || null,
    notes: v.notes || null,
    updated_by: g.actor.id,
  };
  const before = v.id ? (await db.from("operator_agreements").select("*").eq("id", v.id).maybeSingle()).data : null;
  if (before && before.status !== "draft" && !v.activate)
    return fail("An active agreement can't be edited: create a new one and activate it.");
  let id = v.id;
  if (v.id) {
    const { error } = await db.from("operator_agreements").update(row).eq("id", v.id);
    if (error) return fail("Could not save the agreement.");
  } else {
    const { data, error } = await db.from("operator_agreements").insert(row).select("id").single();
    if (error || !data) return fail("Could not save the agreement.");
    id = data.id;
  }
  if (v.activate) {
    await db
      .from("operator_agreements")
      .update({ status: "ended", ends_on: new Date().toISOString().slice(0, 10) })
      .eq("operator_id", v.operatorId)
      .eq("mode", v.mode)
      .eq("status", "active")
      .neq("id", id!);
    const { error } = await db
      .from("operator_agreements")
      .update({ status: "active", confirmed_by: g.actor.id, confirmed_at: new Date().toISOString() })
      .eq("id", id!);
    if (error) return fail("Could not activate the agreement.");
  }
  await audit(
    g.actor,
    v.activate ? "operator_agreement.activate" : "operator_agreement.save",
    "operator_agreement",
    id!,
    before,
    {
      ...row,
      activate: v.activate,
    },
  );
  revalidatePath("/admin/transport/commercial");
  return {
    ok: true,
    message: v.activate ? "Agreement active. New bookings use this commission." : "Agreement saved as a draft.",
  };
}

/** §7: service charges shown to customers before payment. */
export async function saveServiceCharge(input: unknown): Promise<Result> {
  const parsed = serviceChargeSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the charge.");
  const g = await guard(FINANCE_OR_MANAGERS);
  if ("error" in g) return g.error!;
  const v = parsed.data;
  const db = adminDb();
  const row = {
    label: v.label,
    mode: v.mode || null,
    country_code: v.countryCode,
    operator_id: v.operatorId ?? null,
    currency: v.currency,
    flat_minor: v.flatMinor,
    percent_bps: v.percentBps,
    per: v.per,
    refundable: v.refundable,
    is_active: v.isActive,
    updated_by: g.actor.id,
  };
  const before = v.id
    ? (await db.from("transport_service_charges").select("*").eq("id", v.id).maybeSingle()).data
    : null;
  if (v.id && !before) return fail("Charge not found.");
  // Finance edits every charge; a manager only charges for modes they manage ("" = all modes).
  const finance = g.actor.roles.some((r) => (FINANCE_OR_MANAGERS_ALL as readonly Role[]).includes(r));
  const touched = [row.mode, ...(before ? [before.mode as string | null] : [])];
  if (!finance && touched.some((m) => !m || !managesMode(g.actor, m))) return fail("You don't manage this mode.");
  const { error } = v.id
    ? await db.from("transport_service_charges").update(row).eq("id", v.id)
    : await db.from("transport_service_charges").insert(row);
  if (error) return fail("Could not save the charge.");
  await audit(g.actor, "service_charge.save", "service_charge", v.id ?? v.label, before, row);
  revalidatePath("/admin/transport/commercial");
  return { ok: true, message: v.isActive ? "Charge saved. It applies to new bookings." : "Charge switched off." };
}

/** §7: how often statements are prepared automatically for an operator. */
export async function setSettlementCycle(input: unknown): Promise<Result> {
  const parsed = z
    .object({ operatorId: z.uuid(), cycle: z.enum(["manual", "weekly", "fortnightly", "monthly"]) })
    .safeParse(input);
  if (!parsed.success) return fail("Choose a cycle.");
  const g = await guard(FINANCE);
  if ("error" in g) return g.error!;
  const db = adminDb();
  const { data: before } = await db
    .from("transport_operators")
    .select("settlement_cycle")
    .eq("organization_id", parsed.data.operatorId)
    .maybeSingle();
  if (!before) return fail("Operator not found.");
  await db
    .from("transport_operators")
    .update({ settlement_cycle: parsed.data.cycle })
    .eq("organization_id", parsed.data.operatorId);
  await audit(g.actor, "operator.settlement_cycle", "organization", parsed.data.operatorId, before, parsed.data);
  revalidatePath("/admin/transport/commercial");
  return { ok: true, message: "Settlement cycle saved." };
}

/** §5: finance approves (wallet credit) or rejects (retained for reconciliation) a refund. */
export async function decideRefund(input: unknown): Promise<Result> {
  const parsed = z
    .object({ id: z.uuid(), status: z.enum(["approved", "rejected"]), note: z.string().trim().max(1000).optional() })
    .safeParse(input);
  if (!parsed.success) return fail("Choose a decision.");
  const g = await guard(FINANCE);
  if ("error" in g) return g.error!;
  const db = adminDb();
  const { data: before } = await db.from("transport_refunds").select("*").eq("id", parsed.data.id).maybeSingle();
  if (!before) return fail("Refund not found.");
  const { error } = await db.rpc("decide_transport_refund", {
    p_refund: parsed.data.id,
    p_status: parsed.data.status,
    p_actor: g.actor.id,
    p_note: parsed.data.note ?? null,
  });
  if (error) return fail(rpcMessage(error, "Could not record the decision."));
  await audit(
    g.actor,
    `transport_refund.${parsed.data.status}`,
    "transport_refund",
    parsed.data.id,
    before,
    parsed.data,
  );
  revalidatePath("/admin/transport/finance");
  return {
    ok: true,
    message:
      parsed.data.status === "approved" ? "Refund paid to the customer's wallet." : "Refund rejected and retained.",
  };
}

/** §2: JMS creates operators directly: its own fleet, airlines and travel partners. */
export async function createOperatorAsStaff(input: unknown): Promise<Result> {
  const parsed = staffOperatorSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the operator.");
  const g = await guard(MANAGERS);
  if ("error" in g) return g.error!;
  const v = parsed.data;
  if (!v.modes.every((m) => managesMode(g.actor, m))) return fail("You don't manage every mode chosen.");
  if (v.modes.includes("air") && !["airline", "travel_partner"].includes(v.partnerType))
    return fail("Air is sold only through airlines and accredited travel partners.");
  const db = adminDb();
  const { data: org, error } = await db
    .from("organizations")
    .insert({
      kind: "transport_operator",
      name: v.name,
      registration_number: v.registrationNumber || null,
      country_code: v.countryCode,
      address: v.address || null,
      // Still reviewed: documents and an agreement are needed before it can sell (§3).
      status: "submitted",
      submitted_at: new Date().toISOString(),
      created_by: g.actor.id,
    })
    .select("id")
    .single();
  if (error || !org) return fail("Could not create the operator.");
  const { error: e2 } = await db
    .from("transport_operators")
    .insert({ organization_id: org.id, modes: v.modes, partner_type: v.partnerType });
  if (e2) {
    await db.from("organizations").delete().eq("id", org.id);
    return fail("Could not create the operator.");
  }
  await audit(g.actor, "transport_operator.create", "organization", org.id, null, v);
  revalidatePath("/admin/transport/approvals");
  return { ok: true, message: "Operator created. Upload its documents, approve it and add an agreement." };
}

/** §8: partner integrations, configured per operator. Secrets stay in the environment. */
export async function saveIntegration(input: unknown): Promise<Result> {
  const parsed = integrationSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the integration.");
  const g = await guard(MANAGERS);
  if ("error" in g) return g.error!;
  const v = parsed.data;
  if (!managesMode(g.actor, v.mode)) return fail("You don't manage this mode.");
  let config: Record<string, unknown> = {};
  if (v.config?.trim()) {
    try {
      const value: unknown = JSON.parse(v.config);
      if (!value || typeof value !== "object" || Array.isArray(value)) return fail("Settings must be a JSON object.");
      config = value as Record<string, unknown>;
    } catch {
      return fail("Settings must be valid JSON.");
    }
    if (/secret|password|token|key/i.test(Object.keys(config).join(" ")))
      return fail("Don't paste secrets here: put them in an environment variable and name it above.");
  }
  if (v.status !== "inactive") {
    const blocked = canActivate(v.provider, v.purpose, v.mode);
    if (blocked) return fail(blocked);
    if (v.provider !== "manual" && (!v.secretEnv || !process.env[v.secretEnv]))
      return fail("Set the named environment variable on the server before switching this on.");
  }
  const db = adminDb();
  const row = {
    operator_id: v.operatorId,
    mode: v.mode,
    purpose: v.purpose,
    provider: v.provider,
    secret_env: v.secretEnv || null,
    config,
    status: v.status,
    updated_by: g.actor.id,
  };
  const { error } = await db.from("transport_integrations").upsert(row, { onConflict: "operator_id,mode,purpose" });
  if (error) return fail("Could not save the integration.");
  await audit(
    g.actor,
    "transport_integration.save",
    "transport_integration",
    `${v.operatorId}:${v.mode}:${v.purpose}`,
    null,
    row,
  );
  revalidatePath("/admin/transport/commercial");
  return { ok: true, message: `Integration saved (${v.status}).` };
}
