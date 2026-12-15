"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ApprovalStatus } from "@/lib/auth/access";
import type { AuthActionResult } from "@/lib/auth/schemas";
import { REVIEWER_ROLES, STATUS_LABEL, nextStatus, reviewSchema, reviewerMayAct } from "@/lib/approvals/transitions";
import { CITIES } from "@/lib/network/seed";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { adminDb } from "@/server/db";
import { recordAudit } from "@/server/security/audit";

/**
 * Approve, reject, suspend or reinstate riders, courier companies and businesses
 * (A5 rule 9). The status change is made with the service role; database triggers then
 * grant the partner roles and refresh the applicant's claims. Every change is audited.
 */

const invalid = (error: z.ZodError): AuthActionResult => ({
  status: "invalid",
  fieldErrors: z.flattenError(error).fieldErrors as Record<string, string[] | undefined>,
});

type Snapshot = { status: ApprovalStatus; country: string | null; before: Record<string, unknown> };

const REVIEW_COLUMNS = "status, reviewed_by, reviewed_at, review_note";

export async function reviewApplication(input: unknown): Promise<AuthActionResult> {
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const guard = await requireStaffActor(REVIEWER_ROLES);
  if (!guard.ok) return guard.result;
  const { actor } = guard;
  const { kind, id, action, note } = parsed.data;
  const db = adminDb();

  // 1. Current state (and the country it belongs to, for country admins).
  let snap: Snapshot | null = null;
  if (kind === "rider") {
    const { data, error } = await db
      .from("rider_applications")
      .select(`id, user_id, service_city_id, ${REVIEW_COLUMNS}`)
      .eq("id", id)
      .maybeSingle();
    if (error) return loadError();
    if (data) {
      let country: string | null = CITIES.find((c) => c.id === data.service_city_id)?.countryCode ?? null;
      if (!country) {
        const { data: p } = await db.from("profiles").select("country_code").eq("id", data.user_id).maybeSingle();
        country = (p?.country_code as string | null) ?? null;
      }
      snap = { status: data.status, country, before: data };
    }
  } else {
    const { data, error } = await db
      .from("organizations")
      .select(`id, kind, name, country_code, ${REVIEW_COLUMNS}`)
      .eq("id", id)
      .eq("kind", kind === "company" ? "partner" : "merchant")
      .maybeSingle();
    if (error) return loadError();
    if (data) snap = { status: data.status, country: data.country_code, before: data };
  }
  if (!snap) return { status: "error", message: "That application no longer exists." };

  // 2. Scope and transition rules.
  if (!reviewerMayAct(actor.scopes, snap.country)) {
    return { status: "error", code: "forbidden", message: "This application is outside your country scope." };
  }
  const to = nextStatus(snap.status, action);
  if (!to) {
    return {
      status: "error",
      code: "invalid_transition",
      message: `This application is ${STATUS_LABEL[snap.status].toLowerCase()}, so it can't be changed that way. Refresh to see its latest state.`,
    };
  }

  // 3. Update, guarded by the status we read (someone else may have acted meanwhile).
  const review = { status: to, reviewed_by: actor.id, reviewed_at: new Date().toISOString(), review_note: note };
  const table = kind === "rider" ? "rider_applications" : "organizations";
  const { data: updated, error } = await db
    .from(table)
    .update(review)
    .eq("id", id)
    .eq("status", snap.status)
    .select("id");
  if (error) {
    console.error(JSON.stringify({ level: "error", msg: "review_update_failed", kind, code: error.code }));
    return { status: "error", message: "We couldn't save the decision. Please try again." };
  }
  if (!updated?.length) {
    return {
      status: "error",
      code: "conflict",
      message: "Someone else changed this application. Refresh and try again.",
    };
  }
  if (kind === "company") {
    // Keep the application row in step with its company (the company status is what grants access).
    const { error: appError } = await db.from("partner_applications").update(review).eq("organization_id", id);
    if (appError)
      console.error(JSON.stringify({ level: "error", msg: "partner_application_sync_failed", code: appError.code }));
  }

  await recordAudit({
    actorId: actor.id,
    actorRoles: actor.roles,
    action: `approvals.${kind}.${action}`,
    entityType: kind === "rider" ? "rider_application" : "organization",
    entityId: id,
    before: snap.before,
    after: { ...snap.before, ...review },
  });

  revalidatePath("/admin/partners");
  revalidatePath(
    `/admin/partners/${kind === "rider" ? "riders" : kind === "company" ? "companies" : "businesses"}/${id}`,
  );
  const done = { approved: "approved", rejected: "rejected", suspended: "suspended" } as const;
  return { status: "ok", message: `Marked as ${done[to as keyof typeof done] ?? to}.` };
}

function loadError(): AuthActionResult {
  return { status: "error", message: "We couldn't load that application. Please try again." };
}
