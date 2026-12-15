import "server-only";

import type { ApprovalStatus } from "@/lib/auth/access";
import { reviewerMayAct, type ApplicationKind, type RoleScope } from "@/lib/approvals/transitions";
import { CITIES } from "@/lib/network/seed";
import { adminDb } from "@/server/db";

/**
 * Reads for the approvals queue and detail pages (service role, after the page has
 * re-checked the reviewer's role). Documents are served through 5-minute signed URLs
 * from the private `kyc` bucket; nothing is ever made public.
 */

export type QueueItem = {
  id: string;
  kind: ApplicationKind;
  name: string;
  subtitle: string;
  country: string | null;
  status: ApprovalStatus;
  submittedAt: string | null;
};

export type DocumentView = {
  id: string;
  kind: string;
  contentType: string;
  sizeBytes: number;
  status: string;
  createdAt: string;
  url: string | null;
};

export const DOCUMENT_LABELS: Record<string, string> = {
  cac_certificate: "CAC certificate (or equivalent)",
  director_id: "Director's ID",
  proof_of_address: "Proof of address",
  id_card: "ID card",
  drivers_licence: "Driver's licence",
  vehicle_registration: "Vehicle registration",
  selfie: "Selfie",
  operating_licence: "Operating licence",
  insurance_certificate: "Insurance certificate",
};

export const SIGNED_URL_SECONDS = 300;

export async function reviewerScopes(userId: string): Promise<RoleScope[]> {
  const { data, error } = await adminDb().from("user_roles").select("role, country_code").eq("user_id", userId);
  if (error) throw new Error(`reviewer scopes failed: ${error.code}`);
  return (data ?? []) as RoleScope[];
}

export const cityCountry = (cityId: string | null | undefined) =>
  CITIES.find((c) => c.id === cityId)?.countryCode ?? null;
export const cityName = (cityId: string | null | undefined) =>
  CITIES.find((c) => c.id === cityId)?.name ?? cityId ?? null;

export async function loadQueue(
  kind: ApplicationKind,
  statuses: ApprovalStatus[],
  scopes: RoleScope[],
): Promise<QueueItem[]> {
  const db = adminDb();
  if (kind === "rider") {
    const { data, error } = await db
      .from("rider_applications")
      .select("id, user_id, status, vehicle_type, service_city_id, submitted_at")
      .in("status", statuses)
      .order("submitted_at", { ascending: true, nullsFirst: false })
      .limit(200);
    if (error) throw new Error(`rider queue failed: ${error.code}`);
    const rows = (data ?? []) as {
      id: string;
      user_id: string;
      status: ApprovalStatus;
      vehicle_type: string | null;
      service_city_id: string | null;
      submitted_at: string | null;
    }[];
    const ids = rows.map((r) => r.user_id);
    const { data: profiles } = ids.length
      ? await db.from("profiles").select("id, full_name, country_code").in("id", ids)
      : { data: [] };
    const byId = new Map(
      ((profiles ?? []) as { id: string; full_name: string; country_code: string | null }[]).map((p) => [p.id, p]),
    );
    return rows
      .map((r) => {
        const p = byId.get(r.user_id);
        return {
          id: r.id,
          kind,
          name: p?.full_name || "Unnamed applicant",
          subtitle: [r.vehicle_type ? capitalise(r.vehicle_type) : null, cityName(r.service_city_id)]
            .filter(Boolean)
            .join(" · "),
          country: cityCountry(r.service_city_id) ?? p?.country_code ?? null,
          status: r.status,
          submittedAt: r.submitted_at,
        } satisfies QueueItem;
      })
      .filter((i) => reviewerMayAct(scopes, i.country));
  }

  const { data, error } = await db
    .from("organizations")
    .select("id, name, business_type, country_code, status, submitted_at")
    .eq("kind", kind === "company" ? "partner" : "merchant")
    .in("status", statuses)
    .order("submitted_at", { ascending: true, nullsFirst: false })
    .limit(200);
  if (error) throw new Error(`organization queue failed: ${error.code}`);
  return (
    (data ?? []) as {
      id: string;
      name: string;
      business_type: string | null;
      country_code: string;
      status: ApprovalStatus;
      submitted_at: string | null;
    }[]
  )
    .map(
      (o) =>
        ({
          id: o.id,
          kind,
          name: o.name,
          subtitle: [o.business_type ? humanise(o.business_type) : null, o.country_code].filter(Boolean).join(" · "),
          country: o.country_code,
          status: o.status,
          submittedAt: o.submitted_at,
        }) satisfies QueueItem,
    )
    .filter((i) => reviewerMayAct(scopes, i.country));
}

export async function countSubmitted(kind: ApplicationKind): Promise<number | null> {
  const db = adminDb();
  const q =
    kind === "rider"
      ? db.from("rider_applications").select("id", { count: "exact", head: true }).eq("status", "submitted")
      : db
          .from("organizations")
          .select("id", { count: "exact", head: true })
          .eq("kind", kind === "company" ? "partner" : "merchant")
          .eq("status", "submitted");
  const { count, error } = await q;
  return error ? null : (count ?? 0);
}

async function signDocuments(
  rows: {
    id: string;
    kind: string;
    storage_path: string;
    content_type: string;
    size_bytes: number;
    status: string;
    created_at: string;
  }[],
): Promise<DocumentView[]> {
  const bucket = adminDb().storage.from("kyc");
  return Promise.all(
    rows.map(async (d) => {
      const { data } = await bucket.createSignedUrl(d.storage_path, SIGNED_URL_SECONDS);
      return {
        id: d.id,
        kind: d.kind,
        contentType: d.content_type,
        sizeBytes: d.size_bytes,
        status: d.status,
        createdAt: d.created_at,
        url: data?.signedUrl ?? null,
      };
    }),
  );
}

const DOC_COLUMNS = "id, kind, storage_path, content_type, size_bytes, status, created_at";

async function userContact(userId: string) {
  const db = adminDb();
  const [{ data: profile }, { data: auth }] = await Promise.all([
    db
      .from("profiles")
      .select("full_name, phone, phone_verified_at, country_code, city")
      .eq("id", userId)
      .maybeSingle(),
    db.auth.admin.getUserById(userId),
  ]);
  return {
    fullName: (profile?.full_name as string | undefined) || null,
    phone: (profile?.phone as string | null | undefined) ?? null,
    phoneVerified: Boolean(profile?.phone_verified_at),
    country: (profile?.country_code as string | null | undefined) ?? null,
    city: (profile?.city as string | null | undefined) ?? null,
    email: auth?.user?.email ?? null,
  };
}

export type ReviewFields = {
  status: ApprovalStatus;
  submitted_at: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
};

export type PayoutFields = {
  payout_bank_name: string | null;
  payout_account_number: string | null;
  payout_account_name: string | null;
  payout_verified_at: string | null;
};

export async function loadRider(id: string) {
  const db = adminDb();
  const { data, error } = await db.from("rider_applications").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`rider load failed: ${error.code}`);
  if (!data) return null;
  const app = data as ReviewFields &
    PayoutFields & {
      id: string;
      user_id: string;
      personal: Record<string, unknown>;
      vehicle_type: string | null;
      vehicle_registration: string | null;
      plate_number: string | null;
      service_city_id: string | null;
      current_step: string;
      consent_at: string | null;
      created_at: string;
    };
  const [contact, docs, reviewer] = await Promise.all([
    userContact(app.user_id),
    db
      .from("verification_documents")
      .select(DOC_COLUMNS)
      .eq("owner_user_id", app.user_id)
      .is("organization_id", null)
      .order("created_at"),
    reviewerName(app.reviewed_by),
  ]);
  return {
    app,
    contact,
    country: cityCountry(app.service_city_id) ?? contact.country,
    documents: await signDocuments((docs.data ?? []) as Parameters<typeof signDocuments>[0]),
    reviewer,
  };
}

export async function loadOrganization(id: string, kind: "company" | "business") {
  const db = adminDb();
  const { data, error } = await db
    .from("organizations")
    .select("*")
    .eq("id", id)
    .eq("kind", kind === "company" ? "partner" : "merchant")
    .maybeSingle();
  if (error) throw new Error(`organization load failed: ${error.code}`);
  if (!data) return null;
  const org = data as ReviewFields & {
    id: string;
    name: string;
    business_type: string | null;
    registration_number: string | null;
    country_code: string;
    address: string | null;
    created_by: string | null;
    created_at: string;
  };
  const [members, docs, application, reviewer] = await Promise.all([
    db.from("organization_members").select("user_id, role").eq("organization_id", id),
    db.from("verification_documents").select(DOC_COLUMNS).eq("organization_id", id).order("created_at"),
    kind === "company"
      ? db.from("partner_applications").select("*").eq("organization_id", id).maybeSingle()
      : Promise.resolve({ data: null }),
    reviewerName(org.reviewed_by),
  ]);
  const memberRows = (members.data ?? []) as { user_id: string; role: string }[];
  const people = await Promise.all(memberRows.map(async (m) => ({ ...m, ...(await userContact(m.user_id)) })));
  return {
    org,
    application: application.data as
      | (PayoutFields & {
          company: Record<string, unknown>;
          service_areas: string[];
          routes: { origin_city?: string; destination_city?: string; modes?: string[] }[];
          fleet: Record<string, unknown>;
          contact: Record<string, unknown>;
          consent_at: string | null;
        })
      | null,
    people,
    documents: await signDocuments((docs.data ?? []) as Parameters<typeof signDocuments>[0]),
    reviewer,
  };
}

async function reviewerName(userId: string | null): Promise<string | null> {
  if (!userId) return null;
  const { data } = await adminDb().from("profiles").select("full_name").eq("id", userId).maybeSingle();
  return (data?.full_name as string | undefined) || "A JMS reviewer";
}

export function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function humanise(s: string): string {
  return capitalise(s.replace(/_/g, " "));
}
