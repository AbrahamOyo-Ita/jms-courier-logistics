"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminDb } from "@/server/db";
import { recordAudit } from "@/server/security/audit";

/**
 * Dispatch (Phase 5 "reassign", Phase 6 job feeds): JMS operations offer pickup,
 * delivery and line-haul jobs to approved riders and partner companies. The commission
 * is set here by JMS; riders and partners never set their own rates. Reassigning
 * cancels the previous offer of the same kind (one active job per kind).
 */
const DISPATCH_ROLES = ["super_admin", "country_admin", "office_manager", "operations_manager"] as const;
type Result = { ok: true; message: string } | { ok: false; message: string };
const fail = (message: string): Result => ({ ok: false, message });

const commission = z.number().int().min(0).max(100_000_000_00);
const dispatchSchema = z
  .object({
    shipmentId: z.uuid(),
    kind: z.enum(["pickup", "delivery", "line_haul"]),
    assignee: z.union([
      z.object({ type: z.literal("rider"), id: z.uuid() }),
      z.object({ type: z.literal("partner"), id: z.uuid() }),
    ]),
    commissionMinor: commission,
    currency: z.enum(["NGN", "GHS"]),
    offerMinutes: z.number().int().min(1).max(10080),
  })
  .refine((v) => v.kind !== "line_haul" || v.assignee.type === "partner", {
    message: "Line-haul jobs go to a partner company.",
  });

function dbMessage(message: string | undefined, fallback: string) {
  if (!message) return fallback;
  for (const known of [
    "Rider is not approved",
    "Partner company is not approved",
    "This shipment is closed",
    "Line-haul jobs go to a partner company",
  ])
    if (message.includes(known)) return `${known}.`;
  return fallback;
}

async function inScope(shipmentId: string) {
  const scope = await getAdminScope();
  if (!scope.available || scope.originCities?.length === 0) return null;
  let q = adminDb().from("shipments").select("id,tracking_id,status,origin_city_id").eq("id", shipmentId);
  if (scope.originCities) q = q.in("origin_city_id", scope.originCities);
  const { data } = await q.maybeSingle();
  return data;
}

export async function dispatchJob(input: unknown): Promise<Result> {
  const parsed = dispatchSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the job details.");
  const access = await requireStaffActor(DISPATCH_ROLES);
  if (!access.ok) return fail("You cannot dispatch jobs.");
  const p = parsed.data;
  const shipment = await inScope(p.shipmentId);
  if (!shipment) return fail("Shipment is outside your scope.");
  const db = adminDb();
  const { data: before } = await db
    .from("delivery_jobs")
    .select("id,kind,rider_id,partner_org_id,status,commission_minor,commission_currency")
    .eq("shipment_id", shipment.id)
    .eq("kind", p.kind)
    .in("status", ["open", "assigned", "in_progress"])
    .maybeSingle();
  const { data: jobId, error } = await db.rpc("dispatch_delivery_job", {
    p_shipment_id: shipment.id,
    p_kind: p.kind,
    p_rider_id: p.assignee.type === "rider" ? p.assignee.id : null,
    p_partner_org_id: p.assignee.type === "partner" ? p.assignee.id : null,
    p_commission_minor: p.commissionMinor,
    p_currency: p.currency,
    p_offer_minutes: p.offerMinutes,
  });
  if (error || !jobId) return fail(dbMessage(error?.message, "Could not dispatch the job."));
  await recordAudit({
    actorId: access.actor.id,
    actorRoles: access.actor.roles,
    action: before ? "delivery_job_reassigned" : "delivery_job_dispatched",
    entityType: "shipment",
    entityId: shipment.id,
    before: before ?? null,
    after: {
      jobId,
      kind: p.kind,
      assignee: p.assignee,
      commissionMinor: p.commissionMinor,
      currency: p.currency,
      offerMinutes: p.offerMinutes,
    },
  });
  revalidatePath(`/admin/shipments/${shipment.id}`);
  return {
    ok: true,
    message: before ? "Job reassigned. The previous offer was cancelled." : "Job offered. The assignee has been alerted.",
  };
}

export async function cancelJob(input: unknown): Promise<Result> {
  const parsed = z.object({ jobId: z.uuid(), reason: z.string().trim().min(3).max(500) }).safeParse(input);
  if (!parsed.success) return fail("Give a reason for cancelling the job.");
  const access = await requireStaffActor(DISPATCH_ROLES);
  if (!access.ok) return fail("You cannot cancel jobs.");
  const db = adminDb();
  const { data: job } = await db
    .from("delivery_jobs")
    .select("id,shipment_id,kind,status,rider_id,partner_org_id")
    .eq("id", parsed.data.jobId)
    .maybeSingle();
  if (!job || !(await inScope(job.shipment_id))) return fail("Job is outside your scope.");
  if (!["open", "assigned", "in_progress"].includes(job.status)) return fail("This job is already closed.");
  const { error } = await db
    .from("delivery_jobs")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", job.id)
    .eq("status", job.status);
  if (error) return fail("Could not cancel the job.");
  await recordAudit({
    actorId: access.actor.id,
    actorRoles: access.actor.roles,
    action: "delivery_job_cancelled",
    entityType: "shipment",
    entityId: job.shipment_id,
    before: job,
    after: { status: "cancelled", reason: parsed.data.reason },
  });
  revalidatePath(`/admin/shipments/${job.shipment_id}`);
  return { ok: true, message: "Job cancelled." };
}

/** Offer line-haul contracts for every shipment on a manifest to its partner company. */
export async function offerManifestContract(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      manifestId: z.uuid(),
      commissionMinorPerShipment: commission,
      currency: z.enum(["NGN", "GHS"]),
      offerMinutes: z.number().int().min(1).max(10080),
    })
    .safeParse(input);
  if (!parsed.success) return fail("Check the contract details.");
  const access = await requireStaffActor(DISPATCH_ROLES);
  if (!access.ok) return fail("You cannot offer contracts.");
  const db = adminDb();
  const { data: manifest } = await db
    .from("manifests")
    .select("id,code,status,partner_org_id,origin_office_id")
    .eq("id", parsed.data.manifestId)
    .maybeSingle();
  if (!manifest?.partner_org_id) return fail("Assign a partner company to this manifest first.");
  if (manifest.status === "received") return fail("This manifest has already been received.");
  const { data: office } = await db.from("offices").select("city_id").eq("id", manifest.origin_office_id).single();
  const scope = await getAdminScope();
  if (!office || !scope.available || (scope.originCities && !scope.originCities.includes(office.city_id)))
    return fail("Manifest is outside your scope.");
  const { data: lines } = await db.from("manifest_shipments").select("shipment_id").eq("manifest_id", manifest.id);
  if (!lines?.length) return fail("Scan shipments onto the manifest first.");
  let offered = 0;
  for (const line of lines) {
    const { error } = await db.rpc("dispatch_delivery_job", {
      p_shipment_id: line.shipment_id,
      p_kind: "line_haul",
      p_rider_id: null,
      p_partner_org_id: manifest.partner_org_id,
      p_commission_minor: parsed.data.commissionMinorPerShipment,
      p_currency: parsed.data.currency,
      p_offer_minutes: parsed.data.offerMinutes,
    });
    if (!error) offered++;
  }
  await recordAudit({
    actorId: access.actor.id,
    actorRoles: access.actor.roles,
    action: "manifest_contract_offered",
    entityType: "manifest",
    entityId: manifest.id,
    after: { ...parsed.data, partnerOrgId: manifest.partner_org_id, offered, total: lines.length },
  });
  revalidatePath(`/admin/hub/manifests/${manifest.id}`);
  if (!offered) return fail("No contracts could be offered. Check the shipments are still open.");
  return {
    ok: true,
    message:
      offered === lines.length
        ? `Contract offered for all ${offered} shipments.`
        : `Contract offered for ${offered} of ${lines.length} shipments. The rest are closed.`,
  };
}
