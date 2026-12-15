"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminDb } from "@/server/db";
import { initiatePartnerTransfer } from "@/server/phase6/payouts";
import { recordAudit } from "@/server/security/audit";

export async function processPartnerPayout(id: string) {
  if (!z.uuid().safeParse(id).success) return { ok: false as const, message: "Invalid payout request." };
  const access = await requireStaffActor(["super_admin", "finance_officer"]);
  if (!access.ok) return { ok: false as const, message: "Finance access required." };
  const scope = await getAdminScope();
  if (!scope.available || scope.originCities?.length === 0)
    return { ok: false as const, message: "No finance location scope is assigned." };
  const db = adminDb();
  const { data: request } = await db.from("partner_payout_requests").select("*").eq("id", id).maybeSingle();
  if (!request || !["requested", "processing"].includes(request.status))
    return { ok: false as const, message: "Payout is not available." };
  if (scope.originCities) {
    let allowed = false;
    if (request.rider_id) {
      const { data: rider } = await db
        .from("rider_applications")
        .select("service_city_id")
        .eq("user_id", request.rider_id)
        .single();
      allowed = Boolean(rider?.service_city_id && scope.originCities.includes(rider.service_city_id));
    } else if (request.partner_org_id) {
      const { data: org } = await db
        .from("organizations")
        .select("country_code")
        .eq("id", request.partner_org_id)
        .single();
      const { data: cities } = await db
        .from("cities")
        .select("id")
        .eq("country_code", org?.country_code ?? "")
        .in("id", scope.originCities)
        .limit(1);
      allowed = Boolean(cities?.length);
    }
    if (!allowed) return { ok: false as const, message: "Payout is outside your assigned scope." };
  }
  try {
    const result = await initiatePartnerTransfer(id);
    await recordAudit({
      actorId: access.actor.id,
      actorRoles: access.actor.roles,
      action: "partner_payout_initiated",
      entityType: "partner_payout_request",
      entityId: id,
      before: request,
      after: result,
    });
    revalidatePath("/admin/finance/payouts");
    return { ok: true as const, message: `Transfer ${result.status}. Final status follows provider verification.` };
  } catch (error) {
    return { ok: false as const, message: (error as Error).message };
  }
}
