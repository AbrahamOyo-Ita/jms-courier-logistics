"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MERCHANT_PERMISSIONS, permissionsBeyond } from "@/lib/merchant/permissions";
import { teamInviteEmail } from "@/lib/email/templates";
import { emailConfigured, sendEmail } from "@/server/email/send";
import { getPortalSession } from "@/server/auth/session";
import { adminDb } from "@/server/db";
import { requireMerchant } from "@/server/merchant/context";
import { limitKey, overLimit, PUBLIC_FORM_LIMITS } from "@/server/security/rate-limit";

/** Business team (A7): invite members with permissions, change or remove them. */
type Result = { ok: true; message: string } | { ok: false; message: string };
const permissions = z.array(z.enum(MERCHANT_PERMISSIONS)).max(4);

const BEYOND_OWN = "You can only give access that you have yourself. Ask the account owner for the rest.";

export async function inviteTeamMember(input: unknown): Promise<Result> {
  const parsed = z.object({ email: z.email().max(320), permissions }).safeParse(input);
  if (!parsed.success) return { ok: false, message: "Enter a valid email and choose permissions." };
  const access = await requireMerchant("manage_team");
  if (!access.ok) return access;
  const { ctx } = access;
  if (permissionsBeyond(ctx, parsed.data.permissions).length) return { ok: false, message: BEYOND_OWN };
  const email = parsed.data.email.trim().toLowerCase();
  if (!emailConfigured() || !process.env.NEXT_PUBLIC_SITE_URL)
    return { ok: false, message: "Team invitations need email and site URL configuration." };
  const over = await overLimit([limitKey("team-invite", ctx.userId), PUBLIC_FORM_LIMITS.invitesPerUser]);
  if (over) return { ok: false, message: over };
  const db = adminDb();
  const { count } = await db
    .from("merchant_team_invites")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", ctx.org.id)
    .eq("email", email)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString());
  if (count) return { ok: false, message: "An invitation to this email is already open." };
  const token = randomBytes(32).toString("hex");
  const { data: invite, error } = await db
    .from("merchant_team_invites")
    .insert({
      organization_id: ctx.org.id,
      email,
      permissions: [...new Set(parsed.data.permissions)],
      token_hash: createHash("sha256").update(token).digest("hex"),
      invited_by: ctx.userId,
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    })
    .select("id")
    .single();
  if (error || !invite) return { ok: false, message: "Could not create the invitation." };
  const url = new URL(`/team-invite/${token}`, process.env.NEXT_PUBLIC_SITE_URL).toString();
  const message = teamInviteEmail({ organization: ctx.org.name, team: "business", email, url });
  if (!(await sendEmail(email, message, `team-invite/${invite.id}`))) {
    await db.from("merchant_team_invites").delete().eq("id", invite.id);
    return { ok: false, message: "The invitation email could not be sent." };
  }
  revalidatePath("/biz/team");
  return { ok: true, message: `Invitation sent to ${email}. The link expires in seven days.` };
}

export async function revokeTeamInvite(inviteId: string): Promise<Result> {
  if (!z.uuid().safeParse(inviteId).success) return { ok: false, message: "Invitation not found." };
  const access = await requireMerchant("manage_team");
  if (!access.ok) return access;
  const { error } = await adminDb()
    .from("merchant_team_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", inviteId)
    .eq("organization_id", access.ctx.org.id)
    .is("accepted_at", null);
  if (error) return { ok: false, message: "Could not revoke the invitation." };
  revalidatePath("/biz/team");
  return { ok: true, message: "Invitation revoked." };
}

export async function updateMemberPermissions(input: unknown): Promise<Result> {
  const parsed = z.object({ userId: z.uuid(), permissions }).safeParse(input);
  if (!parsed.success) return { ok: false, message: "Choose valid permissions." };
  const access = await requireMerchant("manage_team");
  if (!access.ok) return access;
  if (parsed.data.userId === access.ctx.userId) return { ok: false, message: "You cannot change your own access." };
  // Only what changes counts: someone may already hold more than the person editing them.
  const { data: member } = await adminDb()
    .from("organization_members")
    .select("permissions")
    .eq("organization_id", access.ctx.org.id)
    .eq("user_id", parsed.data.userId)
    .maybeSingle();
  const held = (member?.permissions ?? []) as string[];
  const changed = MERCHANT_PERMISSIONS.filter((p) => held.includes(p) !== parsed.data.permissions.includes(p));
  if (permissionsBeyond(access.ctx, changed).length) return { ok: false, message: BEYOND_OWN };
  const { data, error } = await adminDb()
    .from("organization_members")
    .update({ permissions: [...new Set(parsed.data.permissions)] })
    .eq("organization_id", access.ctx.org.id)
    .eq("user_id", parsed.data.userId)
    .eq("role", "merchant_staff")
    .select("user_id")
    .maybeSingle();
  if (error || !data) return { ok: false, message: "Member not found. The owner's access cannot be changed." };
  revalidatePath("/biz/team");
  return { ok: true, message: "Permissions updated." };
}

export async function removeTeamMember(userId: string): Promise<Result> {
  if (!z.uuid().safeParse(userId).success) return { ok: false, message: "Member not found." };
  const access = await requireMerchant("manage_team");
  if (!access.ok) return access;
  if (userId === access.ctx.userId) return { ok: false, message: "You cannot remove yourself." };
  const db = adminDb();
  const { data, error } = await db
    .from("organization_members")
    .delete()
    .eq("organization_id", access.ctx.org.id)
    .eq("user_id", userId)
    .eq("role", "merchant_staff")
    .select("user_id")
    .maybeSingle();
  if (error || !data) return { ok: false, message: "Member not found. The owner cannot be removed." };
  // Drop the portal role only if they belong to no other business.
  const { count } = await db
    .from("organization_members")
    .select("user_id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("role", "merchant_staff");
  if (!count) await db.from("user_roles").delete().eq("user_id", userId).eq("role", "merchant_staff");
  revalidatePath("/biz/team");
  return { ok: true, message: "Member removed." };
}

export async function acceptTeamInvite(token: string): Promise<Result> {
  if (!/^[0-9a-f]{64}$/.test(token)) return { ok: false, message: "Invalid invitation link." };
  const session = await getPortalSession();
  if (session.kind !== "user" || !session.user.email)
    return { ok: false, message: "Sign in with the invited email address." };
  const db = adminDb();
  const { data: authUser } = await db.auth.admin.getUserById(session.user.id);
  if (!authUser.user?.email_confirmed_at) return { ok: false, message: "Verify your email address before accepting." };
  const { data: invite } = await db
    .from("merchant_team_invites")
    .select("id,organization_id,email,permissions,expires_at,accepted_at,revoked_at")
    .eq("token_hash", createHash("sha256").update(token).digest("hex"))
    .maybeSingle();
  if (
    !invite ||
    invite.accepted_at ||
    invite.revoked_at ||
    new Date(invite.expires_at).getTime() < Date.now() ||
    invite.email.toLowerCase() !== session.user.email.toLowerCase()
  )
    return { ok: false, message: "This invitation has expired, was revoked or belongs to another email address." };
  const { data: org } = await db.from("organizations").select("kind").eq("id", invite.organization_id).single();
  if (org?.kind !== "merchant") return { ok: false, message: "This business is not available." };
  const { error } = await db
    .from("organization_members")
    .upsert(
      {
        organization_id: invite.organization_id,
        user_id: session.user.id,
        role: "merchant_staff",
        permissions: invite.permissions,
      },
      { onConflict: "organization_id,user_id", ignoreDuplicates: true },
    );
  if (error) return { ok: false, message: "Could not add you to the team." };
  const { error: roleError } = await db
    .from("user_roles")
    .upsert(
      { user_id: session.user.id, role: "merchant_staff" },
      { onConflict: "user_id,role,country_code,office_id", ignoreDuplicates: true },
    );
  if (roleError) return { ok: false, message: "Your access could not be activated. Contact support." };
  await db
    .from("merchant_team_invites")
    .update({ accepted_at: new Date().toISOString() })
    .eq("id", invite.id)
    .is("accepted_at", null);
  return { ok: true, message: "Welcome to the team." };
}
