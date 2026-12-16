import { ROLES, type Role } from "./roles";
import type { AccessContext } from "./access";

/**
 * Dev preview personas. When the portal dev preview is allowed (local `next dev`, or a
 * local/CI build with PORTAL_DEV_PREVIEW=true, never Vercel production), the
 * `jms-dev-persona` cookie picks who you are, so every role and approval state can be
 * reviewed and e2e-tested without a Supabase project. Default: every role, approved.
 */
export const DEV_PERSONA_COOKIE = "jms-dev-persona";

type Persona = { label: string; roles: Role[]; approvals?: AccessContext["approvals"]; mfa?: boolean };

export const DEV_PERSONAS = {
  all: {
    label: "Every role (approved)",
    roles: [...ROLES],
    approvals: {
      rider: "approved",
      merchant: "approved",
      partner: "approved",
      driver: "approved",
      operator: "approved",
    },
    mfa: true,
  },
  customer: { label: "Customer", roles: ["customer"] },
  "merchant-pending": {
    label: "Business, not yet verified",
    roles: ["merchant_owner"],
    approvals: { merchant: "draft" },
  },
  merchant: { label: "Business, verified", roles: ["merchant_owner"], approvals: { merchant: "approved" } },
  "rider-draft": { label: "Rider, application in progress", roles: ["customer"], approvals: { rider: "draft" } },
  "rider-pending": { label: "Rider, under review", roles: ["customer"], approvals: { rider: "submitted" } },
  "rider-suspended": { label: "Rider, suspended", roles: ["customer", "rider"], approvals: { rider: "suspended" } },
  rider: { label: "Rider, approved", roles: ["customer", "rider"], approvals: { rider: "approved" } },
  "partner-pending": {
    label: "Courier company, under review",
    roles: ["customer"],
    approvals: { partner: "submitted" },
  },
  partner: { label: "Courier company, approved", roles: ["partner_admin"], approvals: { partner: "approved" } },
  "driver-pending": { label: "Driver, under review", roles: ["customer"], approvals: { driver: "submitted" } },
  driver: { label: "Driver, approved", roles: ["customer", "driver"], approvals: { driver: "approved" } },
  "operator-pending": {
    label: "Transport operator, under review",
    roles: ["customer"],
    approvals: { operator: "submitted" },
  },
  operator: {
    label: "Transport operator, approved",
    roles: ["transport_partner_admin"],
    approvals: { operator: "approved" },
  },
  "transport-manager": { label: "Transport manager", roles: ["transport_manager"], mfa: true },
  "road-manager": { label: "Road transport manager", roles: ["road_transport_manager"], mfa: true },
  "staff-no-mfa": { label: "Support agent, no 2FA yet", roles: ["support_agent"] },
  staff: { label: "Support agent", roles: ["support_agent"], mfa: true },
  "super-admin": { label: "Super admin", roles: ["super_admin"], mfa: true },
} satisfies Record<string, Persona>;

export type DevPersonaId = keyof typeof DEV_PERSONAS;

export function isDevPersona(v: unknown): v is DevPersonaId {
  return typeof v === "string" && Object.hasOwn(DEV_PERSONAS, v);
}

export function devPersonaContext(id: string | undefined): AccessContext {
  const p: Persona = DEV_PERSONAS[isDevPersona(id) ? id : "all"];
  return {
    signedIn: true,
    emailConfirmed: true,
    roles: p.roles,
    approvals: p.approvals ?? {},
    aal: p.mfa ? "aal2" : "aal1",
    mfaEnrolled: Boolean(p.mfa),
  };
}

/** Same rule as before Phase 2: dev server, or an opted-in non-Vercel-production build. */
export function devPreviewAllowed(env: Record<string, string | undefined> = process.env): boolean {
  if (env.VERCEL_ENV === "production") return false;
  return env.NODE_ENV !== "production" || env.PORTAL_DEV_PREVIEW === "true";
}
