import "server-only";

import { adminConfigured } from "@/server/auth/availability";
import { getPortalSession, type SessionUser } from "@/server/auth/session";
import { adminDb } from "@/server/db";

/**
 * Session lookups for transport screens and actions. Every write runs through a
 * service-role Postgres function that re-checks who may act (CLAUDE.md §A9), so these
 * helpers only decide what to show and fail closed when Supabase isn't configured.
 */
export async function signedInUser(): Promise<SessionUser | null> {
  if (!adminConfigured()) return null;
  const session = await getPortalSession();
  return session.kind === "user" ? session.user : null;
}

export type DriverRow = {
  id: string;
  user_id: string;
  operator_id: string | null;
  full_name: string;
  phone: string;
  modes: string[];
  licence_number: string;
  licence_class: string | null;
  licence_expires_on: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  country_code: string;
  status: string;
  review_note: string | null;
};

export async function driverFor(userId: string): Promise<DriverRow | null> {
  const { data } = await adminDb().from("transport_drivers").select("*").eq("user_id", userId).maybeSingle();
  return (data as DriverRow | null) ?? null;
}

export type OperatorContext = {
  userId: string;
  orgId: string;
  name: string;
  status: string;
  role: "transport_partner_admin" | "transport_partner_staff";
  modes: string[];
  isAdmin: boolean;
  countryCode: string;
  partnerType: "operator" | "airline" | "travel_partner" | "jms_fleet";
  settlementCycle: string;
};

export async function operatorFor(userId: string): Promise<OperatorContext | null> {
  const db = adminDb();
  const { data } = await db
    .from("organization_members")
    .select("role, organizations!inner(id,name,status,kind,country_code)")
    .eq("user_id", userId)
    .eq("organizations.kind", "transport_operator")
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const org = data.organizations as unknown as {
    id: string;
    name: string;
    status: string;
    country_code: string | null;
  };
  const { data: profile } = await db
    .from("transport_operators")
    .select("modes,partner_type,settlement_cycle")
    .eq("organization_id", org.id)
    .maybeSingle();
  return {
    userId,
    orgId: org.id,
    name: org.name,
    status: org.status,
    role: data.role,
    modes: (profile?.modes as string[] | undefined) ?? [],
    isAdmin: data.role === "transport_partner_admin",
    countryCode: org.country_code ?? "NG",
    partnerType: (profile?.partner_type as OperatorContext["partnerType"] | undefined) ?? "operator",
    settlementCycle: (profile?.settlement_cycle as string | undefined) ?? "manual",
  };
}

/** The approved operator for the signed-in user, or null. */
export async function currentOperator(): Promise<OperatorContext | null> {
  const user = await signedInUser();
  if (!user) return null;
  const op = await operatorFor(user.id);
  return op && op.status === "approved" ? op : null;
}

/** Friendly text for a Postgres function error (22023/P0001 messages are written for people). */
export function rpcMessage(error: { code?: string; message?: string } | null, fallback: string): string {
  if (!error) return fallback;
  if (error.code === "42501") return "You're not allowed to do that.";
  if (error.message === "seat_unavailable") return "One of those seats was just taken. Please choose again.";
  if ((error.code === "22023" || error.code === "P0001") && error.message) return error.message;
  return fallback;
}

export type RequiredDocument = { kind: string; label: string; expires: boolean; mode: string };

/**
 * The documents a subject must upload, scoped like private.documents_complete: active
 * requirements for its modes and jurisdiction, and for its partner type where a
 * requirement names some.
 */
export async function requiredDocumentsFor(
  subjectType: "operator" | "vehicle" | "driver",
  modes: string[],
  countryCode: string,
  partnerType?: string,
): Promise<RequiredDocument[]> {
  if (!modes.length) return [];
  const { data } = await adminDb()
    .from("transport_required_documents")
    .select("kind,label,expires,mode,applies_to")
    .eq("subject_type", subjectType)
    .eq("country_code", countryCode)
    .eq("is_active", true)
    .in("mode", modes);
  return (data ?? [])
    .filter((r) => !partnerType || !r.applies_to?.length || (r.applies_to as string[]).includes(partnerType))
    .map(({ kind, label, expires, mode }) => ({ kind, label, expires, mode }));
}

/** A driver's documents follow their operator's jurisdiction, or their own if independent. */
export async function driverRequiredDocuments(driver: {
  modes: string[];
  operator_id: string | null;
  country_code?: string | null;
}): Promise<RequiredDocument[]> {
  let country = driver.country_code ?? "NG";
  if (driver.operator_id) {
    const { data } = await adminDb()
      .from("organizations")
      .select("country_code")
      .eq("id", driver.operator_id)
      .maybeSingle();
    country = (data?.country_code as string | undefined) ?? country;
  }
  return requiredDocumentsFor("driver", driver.modes, country);
}
