"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { AuthActionResult } from "@/lib/auth/schemas";
import { siteUrl } from "@/lib/config/brand";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import {
  canRemoveRole,
  inviteRedirectUrl,
  removeRoleSchema,
  revokeInviteSchema,
  staffInviteSchema,
} from "@/lib/staff/schema";
import { adminDb } from "@/server/db";
import { recordAudit } from "@/server/security/audit";
import { AUTH_LIMITS, consume, limitKey, tooManyMessage } from "@/server/security/rate-limit";

/**
 * Staff management (/admin/staff, super_admin only). Staff accounts are invite-only
 * (Phase 2 rule 7). Each action re-checks the role against `user_roles`, uses the
 * service role, and writes the audit log (A5 rule 11).
 */

const invalid = (error: z.ZodError): AuthActionResult => ({
  status: "invalid",
  fieldErrors: z.flattenError(error).fieldErrors as Record<string, string[] | undefined>,
});

const SUPER = ["super_admin"] as const;

export async function inviteStaff(input: unknown): Promise<AuthActionResult> {
  const parsed = staffInviteSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const guard = await requireStaffActor(SUPER);
  if (!guard.ok) return guard.result;
  const { actor } = guard;

  const rl = await consume(limitKey("staff-invite", actor.id), AUTH_LIMITS.signupPerIp);
  if (!rl.ok) {
    return {
      status: "rate_limited",
      message: tooManyMessage(rl.retryAfterSeconds),
      retryAfterSeconds: rl.retryAfterSeconds,
    };
  }

  const { email, roles, countryCode, officeId } = parsed.data;
  const db = adminDb();
  if (officeId) {
    const { data: office } = await db.from("offices").select("id, cities(country_code)").eq("id", officeId).maybeSingle();
    if (!office) return { status: "invalid", fieldErrors: { officeId: ["Choose an office"] } };
    const officeCountryCode = (office.cities as unknown as { country_code: string } | null)?.country_code;
    if (countryCode && officeCountryCode && officeCountryCode !== countryCode)
      return { status: "invalid", fieldErrors: { officeId: ["This office is in a different country"] } };
  }
  const { data: invite, error } = await db
    .from("staff_invites")
    .insert({ email, roles, country_code: countryCode, office_id: officeId, invited_by: actor.id })
    .select("id, email, roles, country_code, office_id, expires_at")
    .single();
  if (error || !invite) {
    if (error?.code === "23505") {
      return { status: "invalid", fieldErrors: { email: ["There is already an open invite for this email."] } };
    }
    console.error(JSON.stringify({ level: "error", msg: "staff_invite_insert_failed", code: error?.code }));
    return { status: "error", message: "We couldn't create the invite. Please try again." };
  }

  const { error: mailError } = await db.auth.admin.inviteUserByEmail(email, {
    redirectTo: inviteRedirectUrl(siteUrl()),
  });
  if (mailError) {
    // Don't leave an open invite behind that nobody received.
    await db.from("staff_invites").update({ revoked_at: new Date().toISOString() }).eq("id", invite.id);
    await recordAudit({
      actorId: actor.id,
      actorRoles: actor.roles,
      action: "staff.invite_failed",
      entityType: "staff_invite",
      entityId: invite.id,
      after: { ...invite, error_code: mailError.code ?? null },
    });
    const exists = mailError.code === "email_exists" || mailError.code === "user_already_exists";
    return {
      status: "error",
      code: mailError.code,
      message: exists
        ? "This email already has a JMS account. Invites are for new staff; ask an engineer to grant roles to existing accounts."
        : "The invite email couldn't be sent, so the invite was cancelled. Check the address and try again.",
    };
  }

  await recordAudit({
    actorId: actor.id,
    actorRoles: actor.roles,
    action: "staff.invite",
    entityType: "staff_invite",
    entityId: invite.id,
    after: invite,
  });
  revalidatePath("/admin/staff");
  return { status: "ok", message: `Invite sent to ${email}. It expires in 7 days.` };
}

export async function revokeStaffInvite(input: unknown): Promise<AuthActionResult> {
  const parsed = revokeInviteSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const guard = await requireStaffActor(SUPER);
  if (!guard.ok) return guard.result;
  const { actor } = guard;

  const db = adminDb();
  const { data: before, error: readError } = await db
    .from("staff_invites")
    .select("id, email, roles, country_code, office_id, accepted_at, revoked_at, user_id")
    .eq("id", parsed.data.inviteId)
    .maybeSingle();
  if (readError) return { status: "error", message: "We couldn't load that invite. Please try again." };
  if (!before) return { status: "error", message: "That invite no longer exists." };
  if (before.revoked_at || before.accepted_at) return { status: "error", message: "That invite is already closed." };

  const revokedAt = new Date().toISOString();
  const { error } = await db
    .from("staff_invites")
    .update({ revoked_at: revokedAt })
    .eq("id", before.id)
    .is("revoked_at", null);
  if (error) return { status: "error", message: "We couldn't revoke the invite. Please try again." };

  await recordAudit({
    actorId: actor.id,
    actorRoles: actor.roles,
    action: "staff.invite_revoke",
    entityType: "staff_invite",
    entityId: before.id,
    before,
    after: { ...before, revoked_at: revokedAt },
  });
  revalidatePath("/admin/staff");
  return {
    status: "ok",
    message: before.user_id
      ? "Invite revoked. The account was already created: remove its roles below if it shouldn't have access."
      : "Invite revoked.",
  };
}

export async function removeStaffRole(input: unknown): Promise<AuthActionResult> {
  const parsed = removeRoleSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const guard = await requireStaffActor(SUPER);
  if (!guard.ok) return guard.result;
  const { actor } = guard;

  const db = adminDb();
  const { data: row, error: readError } = await db
    .from("user_roles")
    .select("id, user_id, role, country_code, office_id, granted_by, created_at")
    .eq("id", parsed.data.userRoleId)
    .maybeSingle();
  if (readError) return { status: "error", message: "We couldn't load that role. Please try again." };
  if (!row) return { status: "error", message: "That role has already been removed." };

  const allowed = canRemoveRole(actor.id, { userId: row.user_id, role: row.role });
  if (!allowed.ok) return { status: "error", code: "forbidden", message: allowed.reason };

  const { error } = await db.from("user_roles").delete().eq("id", row.id);
  if (error) return { status: "error", message: "We couldn't remove the role. Please try again." };

  // The sync_claims trigger updates the user's app_metadata; it applies on their next request.
  await recordAudit({
    actorId: actor.id,
    actorRoles: actor.roles,
    action: "staff.role_remove",
    entityType: "user_role",
    entityId: row.id,
    before: row,
    after: null,
  });
  revalidatePath("/admin/staff");
  return { status: "ok", message: "Role removed. It stops working on their next page load." };
}
