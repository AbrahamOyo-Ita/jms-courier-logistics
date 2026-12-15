"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";
import { adminDb } from "@/server/db";
import { createHash, randomBytes } from "node:crypto";
import { getPartnerOrganization } from "@/server/phase6/partner";

const fail = (message: string) => ({ ok: false as const, message });

export async function setRiderOnline(online: boolean) {
  if (typeof online !== "boolean") return fail("Invalid availability.");
  const session = await getPortalSession();
  if (session.kind !== "user" || session.ctx.approvals.rider !== "approved")
    return fail("Approved rider account required.");
  const { error } = await (await userDb()).rpc("set_rider_presence", { p_online: online });
  if (error) return fail("Could not update your availability.");
  revalidatePath("/rider");
  return { ok: true as const };
}

export async function respondRiderJob(jobId: string, accept: boolean) {
  if (!z.uuid().safeParse(jobId).success || typeof accept !== "boolean") return fail("Invalid job response.");
  const session = await getPortalSession();
  if (session.kind !== "user" || session.ctx.approvals.rider !== "approved")
    return fail("Approved rider account required.");
  const { error } = await (await userDb()).rpc("respond_delivery_job", { p_job_id: jobId, p_accept: accept });
  if (error)
    return fail(accept ? "This offer has expired or is no longer available." : "Could not decline this offer.");
  revalidatePath("/rider");
  return { ok: true as const };
}

export async function respondPartnerJob(jobId: string, accept: boolean) {
  if (!z.uuid().safeParse(jobId).success || typeof accept !== "boolean") return fail("Invalid contract response.");
  const session = await getPortalSession();
  if (session.kind !== "user" || session.ctx.approvals.partner !== "approved")
    return fail("Approved partner account required.");
  const { error } = await (await userDb()).rpc("respond_partner_job", { p_job_id: jobId, p_accept: accept });
  if (error)
    return fail(accept ? "This contract has expired or is no longer available." : "Could not decline this contract.");
  revalidatePath("/partner");
  return { ok: true as const };
}

export async function recordRiderLocation(shipmentId: string, lat: number, lng: number) {
  if (
    !z.uuid().safeParse(shipmentId).success ||
    !Number.isFinite(lat) ||
    Math.abs(lat) > 90 ||
    !Number.isFinite(lng) ||
    Math.abs(lng) > 180
  )
    return fail("Invalid location.");
  const session = await getPortalSession();
  if (session.kind !== "user" || session.ctx.approvals.rider !== "approved")
    return fail("Approved rider account required.");
  const { error } = await (
    await userDb()
  ).rpc("record_rider_location", { p_shipment_id: shipmentId, p_lat: lat, p_lng: lng });
  return error ? fail("Location update failed. Keep the app open and try again.") : { ok: true as const };
}

export async function markRiderArrival(jobId: string) {
  if (!z.uuid().safeParse(jobId).success) return fail("Invalid job.");
  const session = await getPortalSession();
  if (session.kind !== "user" || session.ctx.approvals.rider !== "approved")
    return fail("Approved rider account required.");
  const { error } = await (await userDb()).rpc("mark_rider_arrival", { p_job_id: jobId });
  if (error) return fail("Arrival could not be recorded for this delivery.");
  revalidatePath("/rider");
  return { ok: true as const };
}

export async function requestRiderPayout(amountMinor: number, currency: "NGN" | "GHS") {
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0 || !["NGN", "GHS"].includes(currency))
    return fail("Enter a valid amount.");
  const session = await getPortalSession();
  if (session.kind !== "user" || session.ctx.approvals.rider !== "approved")
    return fail("Approved rider account required.");
  const { error } = await (
    await userDb()
  ).rpc("request_partner_payout", {
    p_rider_id: session.user.id,
    p_partner_org_id: null,
    p_amount_minor: amountMinor,
    p_currency: currency,
  });
  if (error) return fail("Check your available balance and verified bank account.");
  revalidatePath("/rider/earnings");
  return { ok: true as const };
}

export async function requestCompanyPayout(orgId: string, amountMinor: number, currency: "NGN" | "GHS") {
  if (
    !z.uuid().safeParse(orgId).success ||
    !Number.isSafeInteger(amountMinor) ||
    amountMinor <= 0 ||
    !["NGN", "GHS"].includes(currency)
  )
    return fail("Enter a valid amount.");
  const session = await getPortalSession();
  if (session.kind !== "user" || session.ctx.approvals.partner !== "approved")
    return fail("Approved partner account required.");
  const { error } = await (
    await userDb()
  ).rpc("request_partner_payout", {
    p_rider_id: null,
    p_partner_org_id: orgId,
    p_amount_minor: amountMinor,
    p_currency: currency,
  });
  if (error) return fail("Check your available balance, admin access, and verified bank account.");
  revalidatePath("/partner/settlements");
  return { ok: true as const };
}

export async function openRiderSupport(shipmentId: string, kind: "chat" | "call", message: string) {
  const parsed = z
    .object({ shipmentId: z.uuid(), kind: z.enum(["chat", "call"]), message: z.string().trim().min(3).max(2000) })
    .safeParse({ shipmentId, kind, message });
  if (!parsed.success) return fail("Enter a short message for support.");
  const session = await getPortalSession();
  if (session.kind !== "user" || session.ctx.approvals.rider !== "approved")
    return fail("Approved rider account required.");
  const db = await userDb();
  const { data: job } = await db
    .from("delivery_jobs")
    .select("id")
    .eq("shipment_id", shipmentId)
    .eq("rider_id", session.user.id)
    .in("status", ["assigned", "in_progress"])
    .maybeSingle();
  if (!job) return fail("This shipment is not assigned to you.");
  const row = {
    shipment_id: shipmentId,
    customer_user_id: session.user.id,
    subject: kind === "call" ? "Rider callback request" : "Rider support chat",
    description: parsed.data.message,
    priority: kind === "call" ? "high" : "normal",
  };
  const { data, error } = await adminDb().from("support_tickets").insert(row).select("id").single();
  if (error || !data) return fail("Could not reach support. Try again.");
  revalidatePath(`/rider/deliver/${shipmentId}`);
  revalidatePath("/admin/support");
  return { ok: true as const, id: data.id };
}

export async function replyRiderSupport(ticketId: string, body: string) {
  const parsed = z
    .object({ ticketId: z.uuid(), body: z.string().trim().min(1).max(2000) })
    .safeParse({ ticketId, body });
  if (!parsed.success) return fail("Enter a message.");
  const session = await getPortalSession();
  if (session.kind !== "user" || session.ctx.approvals.rider !== "approved")
    return fail("Approved rider account required.");
  const db = await userDb();
  const { data: ticket } = await db
    .from("support_tickets")
    .select("id,shipment_id,status")
    .eq("id", ticketId)
    .eq("customer_user_id", session.user.id)
    .maybeSingle();
  if (!ticket || !ticket.shipment_id || ticket.status === "closed") return fail("Support thread is unavailable.");
  const { data: job } = await db
    .from("delivery_jobs")
    .select("id")
    .eq("shipment_id", ticket.shipment_id)
    .eq("rider_id", session.user.id)
    .maybeSingle();
  if (!job) return fail("This shipment is not assigned to you.");
  const { error } = await adminDb()
    .from("support_replies")
    .insert({ ticket_id: ticketId, author_id: session.user.id, body: parsed.data.body, visibility: "customer" });
  if (error) return fail("Could not send message.");
  revalidatePath(`/rider/deliver/${ticket.shipment_id}`);
  revalidatePath(`/admin/support/${ticketId}`);
  return { ok: true as const };
}

export async function invitePartnerStaff(email: string) {
  const parsed = z.email().safeParse(email.trim().toLowerCase());
  if (!parsed.success) return fail("Enter a valid email address.");
  const session = await getPortalSession();
  const org = await getPartnerOrganization();
  if (session.kind !== "user" || !org?.isAdmin) return fail("Company admin access required.");
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM || !process.env.NEXT_PUBLIC_SITE_URL)
    return fail("Team invitations need email and site URL configuration.");
  const token = randomBytes(32).toString("hex");
  const hash = createHash("sha256").update(token).digest("hex");
  const db = adminDb();
  const { data: invite, error } = await db
    .from("partner_team_invites")
    .insert({
      organization_id: org.id,
      email: parsed.data,
      token_hash: hash,
      invited_by: session.user.id,
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    })
    .select("id")
    .single();
  if (error || !invite) return fail("Could not create the invitation.");
  const url = new URL(`/partner-invite/${token}`, process.env.NEXT_PUBLIC_SITE_URL).toString();
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [parsed.data],
        subject: `Join ${org.name} on JMS`,
        text: `${org.name} invited you to its JMS courier team. Sign in with ${parsed.data} and accept within seven days: ${url}`,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error("email failed");
  } catch {
    await db.from("partner_team_invites").delete().eq("id", invite.id);
    return fail("Invitation email could not be sent.");
  }
  revalidatePath("/partner/team");
  return { ok: true as const };
}

export async function acceptPartnerInvite(token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return fail("Invalid invitation link.");
  const session = await getPortalSession();
  if (session.kind !== "user" || !session.user.email) return fail("Sign in with the invited email address.");
  const { data: authUser } = await adminDb().auth.admin.getUserById(session.user.id);
  if (!authUser.user?.email_confirmed_at) return fail("Verify your email address before accepting.");
  const hash = createHash("sha256").update(token).digest("hex");
  const db = adminDb();
  const { data: invite } = await db
    .from("partner_team_invites")
    .select("id,organization_id,email,expires_at,accepted_at")
    .eq("token_hash", hash)
    .maybeSingle();
  if (
    !invite ||
    invite.accepted_at ||
    new Date(invite.expires_at).getTime() < Date.now() ||
    invite.email.toLowerCase() !== session.user.email.toLowerCase()
  )
    return fail("Invitation is expired or belongs to another email address.");
  const { data: org } = await db.from("organizations").select("status,kind").eq("id", invite.organization_id).single();
  if (org?.kind !== "partner" || org.status !== "approved")
    return fail("This company is not available for team access.");
  const { error } = await db
    .from("organization_members")
    .upsert(
      { organization_id: invite.organization_id, user_id: session.user.id, role: "partner_staff" },
      { onConflict: "organization_id,user_id", ignoreDuplicates: true },
    );
  if (error) return fail("Could not add you to the company team.");
  const { error: roleError } = await db
    .from("user_roles")
    .upsert(
      { user_id: session.user.id, role: "partner_staff" },
      { onConflict: "user_id,role,country_code,office_id", ignoreDuplicates: true },
    );
  if (roleError) return fail("Your access could not be activated. Contact support.");
  await db
    .from("partner_team_invites")
    .update({ accepted_at: new Date().toISOString() })
    .eq("id", invite.id)
    .is("accepted_at", null);
  revalidatePath("/partner/team");
  return { ok: true as const };
}

export async function rateRiderDelivery(jobId: string, rating: number, comment: string) {
  const parsed = z
    .object({ jobId: z.uuid(), rating: z.number().int().min(1).max(5), comment: z.string().trim().max(1000) })
    .safeParse({ jobId, rating, comment });
  if (!parsed.success) return fail("Choose a rating from one to five stars.");
  const session = await getPortalSession();
  if (session.kind !== "user") return fail("Sign in to rate this delivery.");
  const { error } = await (
    await userDb()
  ).rpc("rate_delivery", { p_job_id: jobId, p_rating: rating, p_comment: comment || null });
  if (error) return fail("This delivery cannot be rated or has already been rated.");
  return { ok: true as const };
}
