"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { KYC_BUCKET, KYC_CONTENT_TYPES, KYC_EXTENSION, KYC_MAX_BYTES } from "@/lib/applications/kyc";
import { ID_TYPES } from "@/lib/customs/compliance";
import { CLAIM_BUCKET, TICKET_CATEGORIES } from "@/lib/support/cases";
import { adminConfigured } from "@/server/auth/availability";
import { getPortalSession } from "@/server/auth/session";
import { adminDb } from "@/server/db";
import { consume, limitKey, tooManyMessage } from "@/server/security/rate-limit";

/**
 * Customer-side claims (with evidence), support tickets and the sender identity check.
 * Rows are written with the service role after ownership is checked here; customers
 * read them back through RLS. Files go straight from the browser to private buckets
 * through signed upload URLs whose paths the server chooses.
 */
type Result<T = object> = ({ ok: true; message?: string } & T) | { ok: false; message: string };
const fail = (message: string) => ({ ok: false as const, message });
const MAX_EVIDENCE = 10;

async function signedIn() {
  if (!adminConfigured()) return null;
  const session = await getPortalSession();
  return session.kind === "user" ? session.user : null;
}

/** The user sent it, or it belongs to a business where they can create shipments. */
async function ownShipment(userId: string, where: { id?: string; trackingId?: string }) {
  const db = adminDb();
  let q = db.from("shipments").select("id,tracking_id,status,sender_user_id,organization_id,paid_currency,paid_amount_minor");
  q = where.id ? q.eq("id", where.id) : q.eq("tracking_id", where.trackingId!);
  const { data: s } = await q.maybeSingle();
  if (!s) return null;
  if (s.sender_user_id === userId) return s;
  if (!s.organization_id) return null;
  const { data: m } = await db
    .from("organization_members")
    .select("role,permissions")
    .eq("organization_id", s.organization_id)
    .eq("user_id", userId)
    .maybeSingle();
  if (!m) return null;
  return m.role === "merchant_owner" || (m.permissions as string[]).includes("create_shipments") ? s : null;
}

// ---------------------------------------------------------------------------------
// Claims
// ---------------------------------------------------------------------------------
export async function createCustomerClaim(input: unknown): Promise<Result<{ id: string }>> {
  const parsed = z
    .object({
      shipmentId: z.uuid(),
      kind: z.enum(["damaged", "delayed", "lost"]),
      description: z.string().trim().min(20, "Describe what happened in at least 20 characters").max(5000),
      claimedAmountMinor: z.number().int().min(0).max(1_000_000_000_000),
    })
    .safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the claim details.");
  const user = await signedIn();
  if (!user) return fail("Sign in to file a claim.");
  const limit = await consume(limitKey("claim", user.id), { max: 5, windowSeconds: 3600 });
  if (!limit.ok) return fail(tooManyMessage(limit.retryAfterSeconds));
  const s = await ownShipment(user.id, { id: parsed.data.shipmentId });
  if (!s) return fail("We couldn't find that shipment on your account.");
  if (s.status === "cancelled" || !s.paid_amount_minor) return fail("Claims can only be filed for paid, active shipments.");
  if (parsed.data.kind !== "delayed" && s.status === "booked")
    return fail("This shipment hasn't been collected yet. Contact support if something is wrong.");
  const { data, error } = await adminDb()
    .from("claims")
    .insert({
      shipment_id: s.id,
      claimant_user_id: user.id,
      kind: parsed.data.kind,
      description: parsed.data.description,
      claimed_amount_minor: parsed.data.claimedAmountMinor || null,
      currency: s.paid_currency,
    })
    .select("id")
    .single();
  if (error?.code === "23505") return fail("You already have an open claim of this type for this shipment.");
  if (error || !data) return fail("Could not file the claim. Please try again.");
  revalidatePath("/app/claims");
  return { ok: true, id: data.id };
}

async function ownOpenClaim(userId: string, claimId: string) {
  const { data } = await adminDb()
    .from("claims")
    .select("id,status,claimant_user_id")
    .eq("id", claimId)
    .eq("claimant_user_id", userId)
    .maybeSingle();
  return data && ["open", "investigating"].includes(data.status) ? data : null;
}

const fileSchema = z.object({
  contentType: z.enum(KYC_CONTENT_TYPES),
  size: z.number().int().min(1).max(KYC_MAX_BYTES),
});

export async function startClaimEvidenceUpload(input: unknown): Promise<Result<{ path: string; token: string }>> {
  const parsed = fileSchema.extend({ claimId: z.uuid() }).safeParse(input);
  if (!parsed.success) return fail("Upload a JPEG, PNG, WebP or PDF up to 10 MB.");
  const user = await signedIn();
  if (!user) return fail("Sign in again to upload.");
  const claim = await ownOpenClaim(user.id, parsed.data.claimId);
  if (!claim) return fail("Evidence can only be added while the claim is open.");
  const db = adminDb();
  const { count } = await db.from("claim_evidence").select("id", { count: "exact", head: true }).eq("claim_id", claim.id);
  if ((count ?? 0) >= MAX_EVIDENCE) return fail(`A claim can hold up to ${MAX_EVIDENCE} files.`);
  const path = `${claim.id}/${crypto.randomUUID()}.${KYC_EXTENSION[parsed.data.contentType]}`;
  const { data, error } = await db.storage.from(CLAIM_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return fail("Could not start the upload.");
  return { ok: true, path, token: data.token };
}

export async function confirmClaimEvidence(input: unknown): Promise<Result> {
  const parsed = fileSchema.extend({ claimId: z.uuid(), path: z.string().max(200) }).safeParse(input);
  if (!parsed.success) return fail("Upload failed.");
  const user = await signedIn();
  if (!user) return fail("Sign in again to upload.");
  const claim = await ownOpenClaim(user.id, parsed.data.claimId);
  if (!claim || !parsed.data.path.startsWith(`${claim.id}/`)) return fail("Upload failed.");
  const db = adminDb();
  const name = parsed.data.path.slice(claim.id.length + 1);
  const { data: found } = await db.storage.from(CLAIM_BUCKET).list(claim.id, { search: name });
  if (!found?.some((f) => f.name === name)) return fail("The file didn't arrive. Try again.");
  const { error } = await db.from("claim_evidence").insert({
    claim_id: claim.id,
    storage_path: parsed.data.path,
    content_type: parsed.data.contentType,
    size_bytes: parsed.data.size,
    uploaded_by: user.id,
  });
  if (error && error.code !== "23505") return fail("Could not save the file.");
  revalidatePath(`/app/claims/${claim.id}`);
  return { ok: true };
}

// ---------------------------------------------------------------------------------
// Support tickets
// ---------------------------------------------------------------------------------

export async function createCustomerTicket(input: unknown): Promise<Result<{ id: string }>> {
  const parsed = z
    .object({
      subject: z.string().trim().min(3, "Add a short subject").max(200),
      category: z.enum(TICKET_CATEGORIES.map((c) => c.value) as [string, ...string[]]),
      trackingId: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^JMS-[A-Z]{2}-[A-Z]{2}-\d{6}$/, "Tracking IDs look like JMS-NG-GH-000125")
        .optional()
        .or(z.literal("")),
      buyShipId: z.uuid().optional(),
      description: z.string().trim().min(10, "Tell us a little more (at least 10 characters)").max(5000),
    })
    .safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the request.");
  const user = await signedIn();
  if (!user) return fail("Sign in to contact support.");
  const limit = await consume(limitKey("ticket", user.id), { max: 5, windowSeconds: 3600 });
  if (!limit.ok) return fail(tooManyMessage(limit.retryAfterSeconds));
  const db = adminDb();
  let shipmentId: string | null = null;
  if (parsed.data.trackingId) {
    const s = await ownShipment(user.id, { trackingId: parsed.data.trackingId });
    if (!s) return fail("That tracking ID isn't on your account. Leave it blank or check it.");
    shipmentId = s.id;
  }
  let buyShipId: string | null = null;
  if (parsed.data.buyShipId) {
    const { data: r } = await db.from("buy_ship_requests").select("id").eq("id", parsed.data.buyShipId).eq("user_id", user.id).maybeSingle();
    buyShipId = r?.id ?? null;
  }
  const { data, error } = await db
    .from("support_tickets")
    .insert({
      customer_user_id: user.id,
      shipment_id: shipmentId,
      buy_ship_request_id: buyShipId,
      subject: parsed.data.subject,
      category: parsed.data.category,
      description: parsed.data.description,
    })
    .select("id")
    .single();
  if (error || !data) return fail("Could not send your request. Please try again.");
  revalidatePath("/app/support");
  revalidatePath("/admin/support");
  return { ok: true, id: data.id };
}

export async function replyToTicket(input: unknown): Promise<Result> {
  const parsed = z.object({ ticketId: z.uuid(), body: z.string().trim().min(1).max(5000) }).safeParse(input);
  if (!parsed.success) return fail("Write a reply.");
  const user = await signedIn();
  if (!user) return fail("Sign in to reply.");
  const limit = await consume(limitKey("ticket-reply", user.id), { max: 30, windowSeconds: 3600 });
  if (!limit.ok) return fail(tooManyMessage(limit.retryAfterSeconds));
  const db = adminDb();
  const { data: t } = await db
    .from("support_tickets")
    .select("id,status")
    .eq("id", parsed.data.ticketId)
    .eq("customer_user_id", user.id)
    .maybeSingle();
  if (!t) return fail("Request not found.");
  if (t.status === "closed") return fail("This request is closed. Open a new one if you still need help.");
  const { error } = await db
    .from("support_replies")
    .insert({ ticket_id: t.id, author_id: user.id, body: parsed.data.body, visibility: "customer" });
  if (error) return fail("Could not send your reply.");
  if (t.status !== "open") await db.from("support_tickets").update({ status: "open" }).eq("id", t.id);
  else await db.from("support_tickets").update({ updated_at: new Date().toISOString() }).eq("id", t.id);
  revalidatePath(`/app/support/${t.id}`);
  return { ok: true };
}

// ---------------------------------------------------------------------------------
// Sender identity check (international shipments above the declared-value threshold)
// ---------------------------------------------------------------------------------
export async function startIdentityUpload(input: unknown): Promise<Result<{ path: string; token: string }>> {
  const parsed = fileSchema.extend({ kind: z.enum(["document", "selfie"]) }).safeParse(input);
  if (!parsed.success) return fail("Upload a JPEG, PNG, WebP or PDF up to 10 MB.");
  if (parsed.data.kind === "selfie" && parsed.data.contentType === "application/pdf") return fail("The selfie must be a photo.");
  const user = await signedIn();
  if (!user) return fail("Sign in again to upload.");
  const limit = await consume(limitKey("identity-upload", user.id), { max: 20, windowSeconds: 3600 });
  if (!limit.ok) return fail(tooManyMessage(limit.retryAfterSeconds));
  const path = `${user.id}/sender-${parsed.data.kind}-${crypto.randomUUID()}.${KYC_EXTENSION[parsed.data.contentType]}`;
  const { data, error } = await adminDb().storage.from(KYC_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return fail("Could not start the upload.");
  return { ok: true, path, token: data.token };
}

async function uploaded(userId: string, path: string, kind: "document" | "selfie") {
  if (!new RegExp(`^${userId}/sender-${kind}-[0-9a-f-]{36}\\.(jpg|png|webp|pdf)$`).test(path)) return false;
  const name = path.slice(userId.length + 1);
  const { data } = await adminDb().storage.from(KYC_BUCKET).list(userId, { search: name });
  return Boolean(data?.some((f) => f.name === name));
}

export async function submitIdentityCheck(input: unknown): Promise<Result> {
  const parsed = z
    .object({
      fullName: z.string().trim().min(2, "Enter your full name as on the ID").max(120),
      dateOfBirth: z.iso.date(),
      idType: z.enum(ID_TYPES.map((t) => t.value) as [string, ...string[]]),
      idNumber: z.string().trim().regex(/^[A-Za-z0-9 -]{6,30}$/, "Enter the ID number as printed"),
      documentPath: z.string().max(200),
      selfiePath: z.string().max(200).optional(),
    })
    .safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check your details.");
  const age = (Date.now() - new Date(parsed.data.dateOfBirth).getTime()) / (365.25 * 86_400_000);
  if (age < 18 || age > 120) return fail("You must be at least 18 to send international shipments.");
  const user = await signedIn();
  if (!user) return fail("Sign in again.");
  const db = adminDb();
  const { data: existing } = await db.from("sender_kyc").select("status").eq("user_id", user.id).maybeSingle();
  if (existing?.status === "approved") return fail("Your identity is already verified.");
  if (!(await uploaded(user.id, parsed.data.documentPath, "document"))) return fail("Upload a photo or scan of your ID first.");
  if (parsed.data.selfiePath && !(await uploaded(user.id, parsed.data.selfiePath, "selfie"))) return fail("The selfie upload didn't finish.");
  const digits = parsed.data.idNumber.replace(/[\s-]/g, "");
  const row = {
    user_id: user.id,
    full_name: parsed.data.fullName,
    date_of_birth: parsed.data.dateOfBirth,
    id_type: parsed.data.idType,
    id_number_last4: digits.slice(-4),
    document_path: parsed.data.documentPath,
    selfie_path: parsed.data.selfiePath ?? null,
    status: "pending",
    review_note: null,
    reviewed_by: null,
    reviewed_at: null,
    submitted_at: new Date().toISOString(),
  };
  const { error } = await db.from("sender_kyc").upsert(row, { onConflict: "user_id" });
  if (error) return fail("Could not submit your details.");
  revalidatePath("/app/identity");
  return { ok: true, message: "Submitted. JMS will review it, usually before your shipment is collected." };
}
