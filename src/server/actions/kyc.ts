"use server";

import { z } from "zod";

import {
  KYC_BUCKET,
  isOwnKycPath,
  kycConfirmSchema,
  kycPath,
  kycUploadRequestSchema,
  type KycContentType,
  type KycDocument,
  type KycKind,
} from "@/lib/applications/kyc";
import { APPLICATION_LIMITS } from "@/lib/applications/limits";
import type { ApplicationResult } from "@/lib/applications/result";
import type { AuthActionResult } from "@/lib/auth/schemas";
import { AUTH_UNAVAILABLE as AUTH_UNAVAILABLE_RESULT, authConfigured } from "@/server/auth/availability";
import { getPortalSession, type SessionUser } from "@/server/auth/session";
import { userDb } from "@/server/db";
import { consume, limitKey, tooManyMessage } from "@/server/security/rate-limit";

/** Accounts aren't live: say so plainly (A1). */
const AUTH_UNAVAILABLE = AUTH_UNAVAILABLE_RESULT as Extract<AuthActionResult, { status: "unavailable" }>;
/**
 * KYC / KYB uploads (Phase 2 rules 2 to 4). Files go straight from the browser to the
 * private `kyc` bucket through a signed upload URL; storage RLS limits every path to
 * the caller's own `<user id>/` folder. The database row is written only after the
 * object exists, through the user's own client so `verification_documents` RLS applies.
 */

type Db = Awaited<ReturnType<typeof userDb>>;

const SIGNED_IN_AGAIN = "Your session has ended. Please log in again to upload documents.";
const ORG_LOCKED = "These documents are with the JMS team for review, so they can't be changed right now.";

async function signedInUser(): Promise<
  { result: ApplicationResult<never> } | { user: SessionUser; db: Db; result?: undefined }
> {
  if (!authConfigured()) return { result: AUTH_UNAVAILABLE };
  const session = await getPortalSession();
  if (session.kind !== "user") return { result: { status: "error", message: SIGNED_IN_AGAIN } };
  return { user: session.user, db: await userDb() };
}

/** The caller administers this organization and it is still editable (draft or needs changes). */
async function canEditOrgDocuments(db: Db, userId: string, organizationId: string): Promise<boolean> {
  const { data: member } = await db
    .from("organization_members")
    .select("role")
    .eq("organization_id", organizationId)
    .eq("user_id", userId)
    .in("role", ["merchant_owner", "partner_admin"])
    .maybeSingle();
  if (!member) return false;
  const { data: org } = await db.from("organizations").select("status").eq("id", organizationId).maybeSingle();
  return Boolean(org && ["draft", "rejected"].includes(org.status as string));
}

/** Personal (rider) documents are frozen while the rider application is under review or approved. */
async function canEditPersonalDocuments(db: Db, userId: string): Promise<boolean> {
  const { data } = await db.from("rider_applications").select("status").eq("user_id", userId).maybeSingle();
  return !data || ["draft", "rejected"].includes(data.status as string);
}

function logError(msg: string, code: string | undefined) {
  console.error(JSON.stringify({ level: "error", msg, code: code ?? null }));
}

export async function createKycUpload(
  input: unknown,
): Promise<ApplicationResult<{ path: string; token: string; signedUrl: string }>> {
  const parsed = kycUploadRequestSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const auth = await signedInUser();
  if (auth.result) return auth.result;
  const { user, db } = auth;

  const limit = await consume(limitKey("kyc-upload", user.id), APPLICATION_LIMITS.kycUploadPerUser);
  if (!limit.ok)
    return {
      status: "rate_limited",
      message: tooManyMessage(limit.retryAfterSeconds),
      retryAfterSeconds: limit.retryAfterSeconds,
    };

  const { organizationId, contentType } = parsed.data;
  const editable = organizationId
    ? await canEditOrgDocuments(db, user.id, organizationId)
    : await canEditPersonalDocuments(db, user.id);
  if (!editable) return { status: "error", message: ORG_LOCKED };

  const path = kycPath(user.id, crypto.randomUUID(), contentType);
  const { data, error } = await db.storage.from(KYC_BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    logError("kyc_signed_upload_failed", (error as { statusCode?: string } | null)?.statusCode);
    return { status: "error", message: "We couldn't start the upload. Please try again." };
  }
  return { status: "ok", data: { path: data.path ?? path, token: data.token, signedUrl: data.signedUrl } };
}

type DocRow = {
  id: string;
  kind: string;
  storage_path: string;
  content_type: string;
  size_bytes: number;
  status: string;
  created_at: string;
  organization_id: string | null;
};

const DOC_COLUMNS = "id, kind, storage_path, content_type, size_bytes, status, created_at, organization_id";

async function toDocument(db: Db, row: DocRow): Promise<KycDocument> {
  let previewUrl: string | null = null;
  if (row.content_type.startsWith("image/")) {
    const { data } = await db.storage.from(KYC_BUCKET).createSignedUrl(row.storage_path, 600);
    previewUrl = data?.signedUrl ?? null;
  }
  return {
    id: row.id,
    kind: row.kind as KycKind,
    contentType: row.content_type as KycContentType,
    size: row.size_bytes,
    status: row.status as KycDocument["status"],
    createdAt: row.created_at,
    organizationId: row.organization_id,
    previewUrl,
  };
}

export async function confirmKycUpload(input: unknown): Promise<ApplicationResult<KycDocument>> {
  const parsed = kycConfirmSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const auth = await signedInUser();
  if (auth.result) return auth.result;
  const { user, db } = auth;
  const { kind, path, contentType, organizationId } = parsed.data;

  if (!isOwnKycPath(path, user.id, contentType)) {
    return { status: "error", message: "That upload doesn't belong to your account." };
  }
  const editable = organizationId
    ? await canEditOrgDocuments(db, user.id, organizationId)
    : await canEditPersonalDocuments(db, user.id);
  if (!editable) return { status: "error", message: ORG_LOCKED };

  // The object must really exist; its stored size is the one we record.
  const [folder, file] = path.split("/") as [string, string];
  const { data: listed, error: listError } = await db.storage.from(KYC_BUCKET).list(folder, { search: file, limit: 1 });
  const object = listed?.find((o) => o.name === file);
  if (listError || !object) {
    return { status: "error", message: "We couldn't find your upload. Please try again." };
  }
  const size = Number((object.metadata as { size?: number } | null)?.size ?? parsed.data.size);

  const { data: row, error } = await db
    .from("verification_documents")
    .insert({
      kind,
      storage_path: path,
      content_type: contentType,
      size_bytes: size,
      organization_id: organizationId ?? null,
    })
    .select(DOC_COLUMNS)
    .single();
  if (error || !row) {
    logError("kyc_document_insert_failed", error?.code);
    await db.storage.from(KYC_BUCKET).remove([path]);
    return { status: "error", message: "We couldn't save that document. Please try again." };
  }

  // One current document per kind: replace older pending copies (the file goes too).
  let older = db
    .from("verification_documents")
    .select("id, storage_path")
    .eq("owner_user_id", user.id)
    .eq("kind", kind)
    .eq("status", "pending")
    .neq("id", (row as DocRow).id);
  older = organizationId ? older.eq("organization_id", organizationId) : older.is("organization_id", null);
  const { data: stale } = await older;
  if (stale?.length) {
    await db
      .from("verification_documents")
      .delete()
      .in(
        "id",
        stale.map((s) => s.id as string),
      );
    await db.storage.from(KYC_BUCKET).remove(stale.map((s) => s.storage_path as string));
  }

  return { status: "ok", data: await toDocument(db, row as DocRow) };
}

export async function removeKycDocument(id: unknown): Promise<ApplicationResult<{ id: string }>> {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { status: "invalid", fieldErrors: { id: ["Unknown document"] } };
  const auth = await signedInUser();
  if (auth.result) return auth.result;
  const { user, db } = auth;

  const { data: doc } = await db
    .from("verification_documents")
    .select(DOC_COLUMNS)
    .eq("id", parsed.data)
    .eq("owner_user_id", user.id)
    .maybeSingle();
  if (!doc) return { status: "error", message: "That document has already been removed." };
  const d = doc as DocRow;
  if (d.status !== "pending") {
    return { status: "error", message: "This document has been reviewed and can't be removed." };
  }
  const editable = d.organization_id
    ? await canEditOrgDocuments(db, user.id, d.organization_id)
    : await canEditPersonalDocuments(db, user.id);
  if (!editable) return { status: "error", message: ORG_LOCKED };

  const { error } = await db.from("verification_documents").delete().eq("id", d.id);
  if (error) {
    logError("kyc_document_delete_failed", error.code);
    return { status: "error", message: "We couldn't remove that document. Please try again." };
  }
  const { error: storageError } = await db.storage.from(KYC_BUCKET).remove([d.storage_path]);
  if (storageError) logError("kyc_object_delete_failed", undefined);
  return { status: "ok", data: { id: d.id } };
}

/** The caller's documents (optionally for one organization), with short-lived previews. */
export async function listKycDocuments(input: { organizationId?: string } = {}): Promise<KycDocument[]> {
  if (!authConfigured()) return [];
  const session = await getPortalSession();
  if (session.kind !== "user") return [];
  const org = input.organizationId ? z.uuid().safeParse(input.organizationId) : null;
  if (org && !org.success) return [];
  const db = await userDb();
  let q = db.from("verification_documents").select(DOC_COLUMNS).order("created_at", { ascending: false });
  q = org?.success
    ? q.eq("organization_id", org.data)
    : q.eq("owner_user_id", session.user.id).is("organization_id", null);
  const { data, error } = await q;
  if (error) {
    logError("kyc_document_list_failed", error.code);
    return [];
  }
  const rows = (data ?? []) as DocRow[];
  // Newest per kind only (older rejected copies stay for reviewers).
  const latest = new Map<string, DocRow>();
  for (const r of rows) if (!latest.has(r.kind)) latest.set(r.kind, r);
  return Promise.all([...latest.values()].map((r) => toDocument(db, r)));
}
