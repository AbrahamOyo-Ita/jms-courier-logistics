"use server";

import { z } from "zod";

import { APPROVAL_STATUSES, type ApprovalStatus } from "@/lib/auth/access";
import { bankVerifySchema, type VerifiedPayout } from "@/lib/applications/bank";
import { BIZ_MISSING, businessDetailsSchema } from "@/lib/applications/business";
import {
  COURIER_MISSING,
  courierOrgPatch,
  courierRowsToDraft,
  courierSaveSchema,
  courierStepPatch,
  isCourierStep,
} from "@/lib/applications/courier";
import { APPLICATION_LIMITS } from "@/lib/applications/limits";
import { mapMissing, parseMissingCodes, type MissingTarget } from "@/lib/applications/missing";
import type { ApplicationResult } from "@/lib/applications/result";
import type { AuthActionResult } from "@/lib/auth/schemas";
import {
  RIDER_MISSING,
  isRiderStep,
  riderRowToDraft,
  riderSaveSchema,
  riderStepPatch,
  type RiderRow,
} from "@/lib/applications/rider";
import type {
  ApplicationSummary,
  BusinessVerificationView,
  CourierApplicationView,
  RiderApplicationView,
} from "@/lib/applications/views";
import {
  AUTH_UNAVAILABLE as AUTH_UNAVAILABLE_RESULT,
  adminConfigured,
  authConfigured,
} from "@/server/auth/availability";
import { getPortalSession, type SessionUser } from "@/server/auth/session";
import { adminDb, userDb } from "@/server/db";
import { getNetwork } from "@/server/network/repository";
import { namesLookAlike, resolveAccount } from "@/server/payments/paystack-banks";
import { recordAudit } from "@/server/security/audit";
import { AUTH_LIMITS, consume, limitKey, tooManyMessage, type LimitRule } from "@/server/security/rate-limit";
import { listKycDocuments } from "./kyc";

/** Accounts aren't live: say so plainly (A1). */
const AUTH_UNAVAILABLE = AUTH_UNAVAILABLE_RESULT as Extract<AuthActionResult, { status: "unavailable" }>;
/**
 * Rider and courier company applications, and business (KYB) verification
 * (BUILD_PROMPT Phase 2 rules 2 to 4). Applicants write only their own draft rows
 * through RLS (`userDb()`), using only the columns granted to them. Status changes go
 * through the database functions. Payout accounts are written with the service role
 * only after Paystack confirms the account, and only on the caller's own draft.
 */

type Db = Awaited<ReturnType<typeof userDb>>;
type Signed = { user: SessionUser; db: Db };

const EDITABLE = ["draft", "rejected"];
const SESSION_ENDED = "Your session has ended. Please log in again.";
const SAVE_FAILED = "We couldn't save this step. Please try again.";

function logError(msg: string, code?: string | null) {
  console.error(JSON.stringify({ level: "error", msg, code: code ?? null }));
}

function asStatus(v: unknown): ApprovalStatus {
  return (APPROVAL_STATUSES as readonly unknown[]).includes(v) ? (v as ApprovalStatus) : "draft";
}

async function signedIn(): Promise<Signed | { result: ApplicationResult<never> }> {
  if (!authConfigured()) return { result: AUTH_UNAVAILABLE };
  const session = await getPortalSession();
  if (session.kind !== "user") return { result: { status: "error", message: SESSION_ENDED } };
  return { user: session.user, db: await userDb() };
}

async function limited(kind: string, userId: string, rule: LimitRule): Promise<ApplicationResult<never> | null> {
  const r = await consume(limitKey(kind, userId), rule);
  return r.ok
    ? null
    : { status: "rate_limited", message: tooManyMessage(r.retryAfterSeconds), retryAfterSeconds: r.retryAfterSeconds };
}

function invalid(error: z.ZodError): ApplicationResult<never> {
  const flat = z.flattenError(error);
  // Nested step values report as "values.x": surface them under their own field names.
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.filter((p) => p !== "values").join(".") || "form";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return {
    status: "invalid",
    fieldErrors: Object.keys(fieldErrors).length ? fieldErrors : flat.fieldErrors,
    message: "Please check the highlighted fields.",
  };
}

function incompleteOrError(
  message: string | undefined,
  code: string | undefined,
  table: Record<string, MissingTarget>,
): ApplicationResult<never> {
  const codes = parseMissingCodes(message);
  if (codes) {
    return {
      status: "incomplete",
      message: "A few things are still needed before you can submit.",
      missing: mapMissing(codes, table),
    };
  }
  if (code === "22023") return { status: "error", message: "This has already been submitted for review." };
  if (code === "42501") return { status: "error", message: "Only the account owner can submit this." };
  logError("application_submit_failed", code);
  return { status: "error", message: "We couldn't submit right now. Please try again." };
}

function payoutFrom(row: Record<string, unknown> | null | undefined, holderName: string): VerifiedPayout | null {
  if (!row?.payout_verified_at || !row.payout_account_number) return null;
  const accountName = String(row.payout_account_name ?? "");
  return {
    bankCode: String(row.payout_bank_code ?? ""),
    bankName: String(row.payout_bank_name ?? ""),
    accountNumber: String(row.payout_account_number),
    accountName,
    verifiedAt: String(row.payout_verified_at),
    namesMatch: namesLookAlike(accountName, holderName),
  };
}

async function knownCityIds(): Promise<Set<string>> {
  return new Set((await getNetwork()).cities.map((c) => c.id));
}

// =================================================================================
// Rider application
// =================================================================================

const RIDER_COLUMNS =
  "id, status, current_step, personal, vehicle_type, vehicle_registration, plate_number, service_city_id, consent_at, review_note, payout_bank_code, payout_bank_name, payout_account_number, payout_account_name, payout_verified_at";

export async function loadRiderApplication(): Promise<RiderApplicationView | null> {
  const auth = await signedIn();
  if ("result" in auth) return null;
  const { user, db } = auth;
  const [{ data: app, error }, { data: profile }, documents] = await Promise.all([
    db.from("rider_applications").select(RIDER_COLUMNS).eq("user_id", user.id).maybeSingle(),
    db.from("profiles").select("full_name, phone, phone_verified_at").eq("id", user.id).maybeSingle(),
    listKycDocuments(),
  ]);
  if (error) {
    logError("rider_application_load_failed", error.code);
    throw new Error("rider_application_load_failed");
  }
  const fullName = String(profile?.full_name ?? user.name ?? "");
  return {
    status: app ? asStatus(app.status) : null,
    currentStep: isRiderStep(app?.current_step) ? app.current_step : "personal",
    values: app ? riderRowToDraft(app as unknown as RiderRow) : {},
    reviewNote: (app?.review_note as string | null) ?? null,
    payout: payoutFrom(app, fullName),
    phone: { verified: Boolean(profile?.phone_verified_at), number: (profile?.phone as string | null) ?? user.phone },
    fullName,
    documents,
  };
}

export async function saveRiderStep(input: unknown): Promise<ApplicationResult<{ savedAt: string }>> {
  const parsed = riderSaveSchema().safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const auth = await signedIn();
  if ("result" in auth) return auth.result;
  const { user, db } = auth;
  const limit = await limited("apply-save", user.id, APPLICATION_LIMITS.saveStepPerUser);
  if (limit) return limit;

  if (parsed.data.step === "city" && !(await knownCityIds()).has(parsed.data.values.serviceCityId)) {
    return { status: "invalid", fieldErrors: { serviceCityId: ["Choose a city from the list"] } };
  }

  const patch = riderStepPatch(parsed.data, new Date());
  const { data: existing } = await db
    .from("rider_applications")
    .select("id, status")
    .eq("user_id", user.id)
    .maybeSingle();
  if (existing && !EDITABLE.includes(existing.status as string)) {
    return { status: "error", message: "Your application is with the JMS team, so it can't be changed right now." };
  }
  const { error } = existing
    ? await db.from("rider_applications").update(patch).eq("user_id", user.id)
    : await db.from("rider_applications").insert(patch);
  if (error) {
    logError("rider_application_save_failed", error.code);
    return { status: "error", message: SAVE_FAILED };
  }
  return { status: "ok", data: { savedAt: new Date().toISOString() } };
}

export async function verifyRiderPayout(input: unknown): Promise<ApplicationResult<VerifiedPayout>> {
  const parsed = bankVerifySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const auth = await signedIn();
  if ("result" in auth) return auth.result;
  const { user, db } = auth;
  const limit = await limited("bank-resolve", user.id, AUTH_LIMITS.bankResolvePerUser);
  if (limit) return limit;
  if (!adminConfigured()) return AUTH_UNAVAILABLE;

  // Make sure the caller has an editable draft (create one if this is their first save).
  const { data: app } = await db.from("rider_applications").select("id, status").eq("user_id", user.id).maybeSingle();
  if (app && !EDITABLE.includes(app.status as string)) {
    return { status: "error", message: "Your application is with the JMS team, so it can't be changed right now." };
  }
  if (!app) {
    const { error } = await db.from("rider_applications").insert({ current_step: "bank" });
    if (error) {
      logError("rider_application_create_failed", error.code);
      return { status: "error", message: SAVE_FAILED };
    }
  }

  const { bankCode, bankName, accountNumber } = parsed.data;
  const resolved = await resolveAccount(accountNumber, bankCode);
  if (!resolved.ok)
    return resolved.reason === "unavailable"
      ? { status: "unavailable", message: resolved.message }
      : { status: "error", message: resolved.message, code: resolved.reason };

  const verifiedAt = new Date().toISOString();
  const { data: updated, error } = await adminDb()
    .from("rider_applications")
    .update({
      payout_bank_code: bankCode,
      payout_bank_name: bankName,
      payout_account_number: accountNumber,
      payout_account_name: resolved.accountName,
      payout_verified_at: verifiedAt,
    })
    .eq("user_id", user.id)
    .in("status", EDITABLE)
    .select("id");
  if (error || updated?.length !== 1) {
    logError("rider_payout_save_failed", error?.code);
    return { status: "error", message: "We verified the account but couldn't save it. Please try again." };
  }
  const { data: profile } = await db.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  await recordAudit({
    actorId: user.id,
    actorRoles: user.roles,
    action: "rider_application.payout_verified",
    entityType: "rider_application",
    entityId: updated[0]!.id as string,
    after: { bank_code: bankCode, account_last4: accountNumber.slice(-4) },
  }).catch(() => logError("rider_payout_audit_failed"));
  return {
    status: "ok",
    data: {
      bankCode,
      bankName,
      accountNumber,
      accountName: resolved.accountName,
      verifiedAt,
      namesMatch: namesLookAlike(resolved.accountName, String(profile?.full_name ?? user.name ?? "")),
    },
  };
}

export async function submitRiderApplication(): Promise<ApplicationResult<{ status: "submitted" }>> {
  const auth = await signedIn();
  if ("result" in auth) return auth.result;
  const { user, db } = auth;
  const limit = await limited("apply-submit", user.id, APPLICATION_LIMITS.submitPerUser);
  if (limit) return limit;
  const { error } = await db.rpc("submit_rider_application");
  if (error) return incompleteOrError(error.message, error.code, RIDER_MISSING);
  await recordAudit({
    actorId: user.id,
    actorRoles: user.roles,
    action: "rider_application.submitted",
    entityType: "rider_application",
    entityId: user.id,
    after: { status: "submitted" },
  }).catch(() => logError("rider_submit_audit_failed"));
  // Refresh the session so the new approval state reaches the cookie straight away.
  await db.auth.refreshSession().catch(() => undefined);
  return { status: "ok", data: { status: "submitted" }, redirectTo: "/pending-approval" };
}

// =================================================================================
// Courier and freight company application
// =================================================================================

const PARTNER_APP_COLUMNS =
  "id, status, current_step, company, service_areas, routes, fleet, contact, consent_at, review_note, payout_bank_code, payout_bank_name, payout_account_number, payout_account_name, payout_verified_at";

/** The caller's partner company (as its admin), if any. */
async function myPartnerOrg(db: Db, userId: string) {
  const { data: memberships } = await db
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", userId)
    .eq("role", "partner_admin");
  const ids = (memberships ?? []).map((m) => m.organization_id as string);
  if (!ids.length) return null;
  const { data: org } = await db
    .from("organizations")
    .select("id, name, country_code, business_type, registration_number, address, status, review_note")
    .in("id", ids)
    .eq("kind", "partner")
    .limit(1)
    .maybeSingle();
  return org;
}

export async function loadCourierApplication(): Promise<CourierApplicationView | null> {
  const auth = await signedIn();
  if ("result" in auth) return null;
  const { user, db } = auth;
  const org = await myPartnerOrg(db, user.id);
  if (!org) {
    return {
      organizationId: null,
      status: null,
      currentStep: "company",
      values: {},
      reviewNote: null,
      payout: null,
      documents: [],
    };
  }
  const [{ data: app, error }, documents] = await Promise.all([
    db.from("partner_applications").select(PARTNER_APP_COLUMNS).eq("organization_id", org.id).maybeSingle(),
    listKycDocuments({ organizationId: org.id as string }),
  ]);
  if (error) {
    logError("partner_application_load_failed", error.code);
    throw new Error("partner_application_load_failed");
  }
  return {
    organizationId: org.id as string,
    status: asStatus(app?.status ?? org.status),
    currentStep: isCourierStep(app?.current_step) ? app.current_step : "company",
    values: courierRowsToDraft({
      org: {
        name: String(org.name),
        country_code: String(org.country_code),
        business_type: (org.business_type as string | null) ?? null,
        registration_number: (org.registration_number as string | null) ?? null,
        address: (org.address as string | null) ?? null,
      },
      app: app
        ? {
            company: app.company as Record<string, unknown> | null,
            service_areas: app.service_areas as string[] | null,
            routes: app.routes,
            fleet: app.fleet as Record<string, unknown> | null,
            contact: app.contact as Record<string, unknown> | null,
            consent_at: app.consent_at as string | null,
          }
        : null,
    }),
    reviewNote: ((app?.review_note ?? org.review_note) as string | null) ?? null,
    payout: payoutFrom(app, String(org.name)),
    documents,
  };
}

export async function saveCourierStep(
  input: unknown,
): Promise<ApplicationResult<{ savedAt: string; organizationId: string }>> {
  const parsed = courierSaveSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const auth = await signedIn();
  if ("result" in auth) return auth.result;
  const { user, db } = auth;
  const limit = await limited("apply-save", user.id, APPLICATION_LIMITS.saveStepPerUser);
  if (limit) return limit;
  const data = parsed.data;

  if (data.step === "areas") {
    const known = await knownCityIds();
    const cities = [
      ...data.values.serviceAreas,
      ...data.values.routes.flatMap((r) => [r.originCityId, r.destinationCityId]),
    ];
    if (cities.some((c) => !known.has(c))) {
      return { status: "invalid", fieldErrors: { serviceAreas: ["Choose cities from the list"] } };
    }
  }

  let organizationId = data.organizationId;
  if (data.step === "company") {
    if (!organizationId) {
      const v = data.values;
      // Creates the draft company, makes the caller its admin and opens the application
      // (returns the existing company if the caller already started one).
      const { data: orgId, error } = await db.rpc("start_partner_application", {
        p_name: v.name,
        p_country_code: v.countryCode,
        p_registration_number: v.registrationNumber,
        p_address: v.address,
        p_business_type: v.businessType,
      });
      if (error || typeof orgId !== "string") {
        logError("partner_application_start_failed", error?.code);
        return { status: "error", message: "We couldn't create your company profile. Please try again." };
      }
      organizationId = orgId;
    }
    const { data: orgRows, error: orgError } = await db
      .from("organizations")
      .update(courierOrgPatch(data.values))
      .eq("id", organizationId)
      .eq("kind", "partner")
      .select("id");
    if (orgError || orgRows?.length !== 1) {
      logError("partner_org_update_failed", orgError?.code);
      return { status: "error", message: "Your company details can't be changed right now." };
    }
  }

  const { data: rows, error } = await db
    .from("partner_applications")
    .update(courierStepPatch(data, new Date()))
    .eq("organization_id", organizationId!)
    .select("id");
  if (error || rows?.length !== 1) {
    logError("partner_application_save_failed", error?.code);
    return {
      status: "error",
      message: error ? SAVE_FAILED : "This application is with the JMS team, so it can't be changed right now.",
    };
  }
  return { status: "ok", data: { savedAt: new Date().toISOString(), organizationId: organizationId! } };
}

const orgOnly = z.object({ organizationId: z.uuid({ message: "Save your company details first" }) });

export async function verifyCourierPayout(input: unknown): Promise<ApplicationResult<VerifiedPayout>> {
  const parsed = bankVerifySchema.extend(orgOnly.shape).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const auth = await signedIn();
  if ("result" in auth) return auth.result;
  const { user, db } = auth;
  const limit = await limited("bank-resolve", user.id, AUTH_LIMITS.bankResolvePerUser);
  if (limit) return limit;
  if (!adminConfigured()) return AUTH_UNAVAILABLE;

  const org = await myPartnerOrg(db, user.id);
  if (!org || org.id !== parsed.data.organizationId) {
    return { status: "error", message: "Only the company admin can set the payout account." };
  }
  const { bankCode, bankName, accountNumber } = parsed.data;
  const resolved = await resolveAccount(accountNumber, bankCode);
  if (!resolved.ok)
    return resolved.reason === "unavailable"
      ? { status: "unavailable", message: resolved.message }
      : { status: "error", message: resolved.message, code: resolved.reason };

  const verifiedAt = new Date().toISOString();
  const { data: updated, error } = await adminDb()
    .from("partner_applications")
    .update({
      payout_bank_code: bankCode,
      payout_bank_name: bankName,
      payout_account_number: accountNumber,
      payout_account_name: resolved.accountName,
      payout_verified_at: verifiedAt,
    })
    .eq("organization_id", org.id as string)
    .in("status", EDITABLE)
    .select("id");
  if (error || updated?.length !== 1) {
    logError("partner_payout_save_failed", error?.code);
    return { status: "error", message: "We verified the account but couldn't save it. Please try again." };
  }
  await recordAudit({
    actorId: user.id,
    actorRoles: user.roles,
    action: "partner_application.payout_verified",
    entityType: "partner_application",
    entityId: updated[0]!.id as string,
    after: { organization_id: org.id, bank_code: bankCode, account_last4: accountNumber.slice(-4) },
  }).catch(() => logError("partner_payout_audit_failed"));
  return {
    status: "ok",
    data: {
      bankCode,
      bankName,
      accountNumber,
      accountName: resolved.accountName,
      verifiedAt,
      namesMatch: namesLookAlike(resolved.accountName, String(org.name)),
    },
  };
}

export async function submitCourierApplication(input: unknown): Promise<ApplicationResult<{ status: "submitted" }>> {
  const parsed = orgOnly.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const auth = await signedIn();
  if ("result" in auth) return auth.result;
  const { user, db } = auth;
  const limit = await limited("apply-submit", user.id, APPLICATION_LIMITS.submitPerUser);
  if (limit) return limit;
  const { error } = await db.rpc("submit_partner_application", { p_organization_id: parsed.data.organizationId });
  if (error) return incompleteOrError(error.message, error.code, COURIER_MISSING);
  await recordAudit({
    actorId: user.id,
    actorRoles: user.roles,
    action: "partner_application.submitted",
    entityType: "organization",
    entityId: parsed.data.organizationId,
    after: { status: "submitted" },
  }).catch(() => logError("partner_submit_audit_failed"));
  await db.auth.refreshSession().catch(() => undefined);
  return { status: "ok", data: { status: "submitted" }, redirectTo: "/pending-approval" };
}

// =================================================================================
// Business verification (KYB)
// =================================================================================

export async function loadBusinessVerification(): Promise<BusinessVerificationView | null> {
  const auth = await signedIn();
  if ("result" in auth) return null;
  const { user, db } = auth;
  const { data: memberships } = await db
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .in("role", ["merchant_owner", "merchant_staff"]);
  const ids = (memberships ?? []).map((m) => m.organization_id as string);
  if (!ids.length) return null;
  const { data: org, error } = await db
    .from("organizations")
    .select(
      "id, name, business_type, registration_number, address, country_code, status, review_note, submitted_at, reviewed_at",
    )
    .in("id", ids)
    .eq("kind", "merchant")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) {
    logError("business_verification_load_failed", error.code);
    throw new Error("business_verification_load_failed");
  }
  if (!org) return null;
  const owner = memberships!.some((m) => m.organization_id === org.id && m.role === "merchant_owner");
  return {
    organizationId: org.id as string,
    status: asStatus(org.status),
    name: String(org.name),
    businessType: (org.business_type as string | null) ?? null,
    registrationNumber: (org.registration_number as string | null) ?? null,
    address: (org.address as string | null) ?? null,
    countryCode: String(org.country_code),
    reviewNote: (org.review_note as string | null) ?? null,
    submittedAt: (org.submitted_at as string | null) ?? null,
    reviewedAt: (org.reviewed_at as string | null) ?? null,
    canSubmit: owner,
    documents: owner ? await listKycDocuments({ organizationId: org.id as string }) : [],
  };
}

export async function saveBusinessDetails(input: unknown): Promise<ApplicationResult<{ savedAt: string }>> {
  const parsed = businessDetailsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const auth = await signedIn();
  if ("result" in auth) return auth.result;
  const { user, db } = auth;
  const limit = await limited("apply-save", user.id, APPLICATION_LIMITS.saveStepPerUser);
  if (limit) return limit;
  const { organizationId, name, businessType, registrationNumber, address } = parsed.data;
  const { data: before } = await db
    .from("organizations")
    .select("name, business_type, registration_number, address")
    .eq("id", organizationId)
    .maybeSingle();
  // RLS: only the owner, and only while the business is a draft or needs changes.
  const { data: rows, error } = await db
    .from("organizations")
    .update({ name, business_type: businessType, registration_number: registrationNumber, address })
    .eq("id", organizationId)
    .eq("kind", "merchant")
    .select("id");
  if (error || rows?.length !== 1) {
    logError("business_details_save_failed", error?.code);
    return {
      status: "error",
      message: error ? SAVE_FAILED : "Your business details are with the JMS team, so they can't be changed right now.",
    };
  }
  await recordAudit({
    actorId: user.id,
    actorRoles: user.roles,
    action: "organization.details_updated",
    entityType: "organization",
    entityId: organizationId,
    before,
    after: { name, business_type: businessType, registration_number: registrationNumber, address },
  }).catch(() => logError("business_details_audit_failed"));
  return { status: "ok", data: { savedAt: new Date().toISOString() } };
}

export async function submitBusinessVerification(input: unknown): Promise<ApplicationResult<{ status: "submitted" }>> {
  const parsed = z.object({ organizationId: z.uuid({ message: "Business not found" }) }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const auth = await signedIn();
  if ("result" in auth) return auth.result;
  const { user, db } = auth;
  const limit = await limited("apply-submit", user.id, APPLICATION_LIMITS.submitPerUser);
  if (limit) return limit;
  const { error } = await db.rpc("submit_business_verification", { p_organization_id: parsed.data.organizationId });
  if (error) return incompleteOrError(error.message, error.code, BIZ_MISSING);
  await recordAudit({
    actorId: user.id,
    actorRoles: user.roles,
    action: "organization.verification_submitted",
    entityType: "organization",
    entityId: parsed.data.organizationId,
    after: { status: "submitted" },
  }).catch(() => logError("business_submit_audit_failed"));
  await db.auth.refreshSession().catch(() => undefined);
  return { status: "ok", data: { status: "submitted" }, message: "Thanks. We're reviewing your documents." };
}

// =================================================================================
// All of the caller's applications (/pending-approval)
// =================================================================================

export async function loadMyApplications(): Promise<ApplicationSummary[] | null> {
  const auth = await signedIn();
  if ("result" in auth) return null;
  const { user, db } = auth;
  const [{ data: rider }, { data: memberships }] = await Promise.all([
    db
      .from("rider_applications")
      .select("status, submitted_at, reviewed_at, review_note")
      .eq("user_id", user.id)
      .maybeSingle(),
    db.from("organization_members").select("organization_id").eq("user_id", user.id),
  ]);
  const out: ApplicationSummary[] = [];
  if (rider) {
    out.push({
      kind: "rider",
      status: asStatus(rider.status),
      name: null,
      submittedAt: (rider.submitted_at as string | null) ?? null,
      reviewedAt: (rider.reviewed_at as string | null) ?? null,
      reviewNote: (rider.review_note as string | null) ?? null,
    });
  }
  const ids = (memberships ?? []).map((m) => m.organization_id as string);
  if (ids.length) {
    const { data: orgs } = await db
      .from("organizations")
      .select("id, kind, name, status, submitted_at, reviewed_at, review_note")
      .in("id", ids);
    for (const o of orgs ?? []) {
      out.push({
        kind: o.kind === "partner" ? "partner" : "merchant",
        status: asStatus(o.status),
        name: String(o.name),
        submittedAt: (o.submitted_at as string | null) ?? null,
        reviewedAt: (o.reviewed_at as string | null) ?? null,
        reviewNote: (o.review_note as string | null) ?? null,
      });
    }
  }
  return out;
}
