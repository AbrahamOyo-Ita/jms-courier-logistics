import { z } from "zod";

import { email } from "@/lib/auth/schemas";
import { STAFF_ROLES, type Role, type StaffRole } from "@/lib/auth/roles";
import { CITIES, COUNTRIES, OFFICES } from "@/lib/network/seed";

/**
 * Staff invites (Phase 2 rule 7: staff accounts are invite-only from /admin/staff).
 * Shared by the invite form and the server action.
 */

/** Role descriptions from CLAUDE.md §A7. */
export const STAFF_ROLE_INFO: Record<StaffRole, { label: string; description: string }> = {
  super_admin: { label: "Super admin", description: "Everything, including staff, roles and settings." },
  country_admin: {
    label: "Country admin",
    description: "Operations, partner approvals and pricing inside one country.",
  },
  office_manager: { label: "Office manager", description: "One hub: check-in, weighing, sorting and dispatch." },
  operations_manager: {
    label: "Operations manager",
    description: "Routing, exceptions and courier scheduling.",
  },
  finance_officer: {
    label: "Finance officer",
    description: "Payments, wallets, reconciliations, payouts and tax.",
  },
  support_agent: { label: "Support agent", description: "Tickets, tracking enquiries and claims." },
  partner_manager: {
    label: "Partner manager",
    description: "Onboarding and performance of partners and riders.",
  },
  transport_manager: {
    label: "Transport manager",
    description: "All passenger transport: services, operators, trips, cases and performance.",
  },
  road_transport_manager: {
    label: "Road transport manager",
    description: "Road services, operators, drivers and trips.",
  },
  sea_transport_manager: { label: "Sea transport manager", description: "Sea services, operators, crews and trips." },
  air_transport_manager: { label: "Air transport manager", description: "Air services, operators, crews and trips." },
  logistics_manager: {
    label: "Logistics manager",
    description: "Parcel logistics, including luggage collections, hubs, routes and exceptions.",
  },
  dispatch_officer: {
    label: "Dispatch officer",
    description: "Assigns pickups (including passenger luggage) to riders and agents.",
  },
};

export const STAFF_COUNTRY_CODES = COUNTRIES.map((c) => c.code) as [string, ...string[]];

/** Country of an office, from its city (null if the seed doesn't know it). */
export function officeCountry(officeId: string): string | null {
  const office = OFFICES.find((o) => o.id === officeId);
  return CITIES.find((c) => c.id === office?.cityId)?.countryCode ?? null;
}

/** "" from a select means "no scope". */
const optionalChoice = <T extends [string, ...string[]]>(values: T, message: string) =>
  z
    .union([z.literal(""), z.enum(values, { message })])
    .optional()
    .transform((v) => (v ? v : null));

export const staffInviteSchema = z
  .object({
    email,
    roles: z
      .array(z.enum(STAFF_ROLES, { message: "Choose a staff role" }))
      .min(1, "Choose at least one role")
      .transform((r) => [...new Set(r)]),
    countryCode: optionalChoice(STAFF_COUNTRY_CODES, "Choose a country"),
    // Offices are maintained in the database; the server checks the office exists and its country.
    officeId: z
      .union([z.literal(""), z.string().regex(/^[a-z0-9-]{1,80}$/, "Choose an office")])
      .optional()
      .transform((v) => (v ? v : null)),
  })
  .superRefine((v, ctx) => {
    const scoped = Boolean(v.countryCode || v.officeId);
    if (v.roles.includes("super_admin") && scoped) {
      ctx.addIssue({
        code: "custom",
        path: ["roles"],
        message: "Super admins can't be scoped to a country or office. Invite them without a scope.",
      });
    }
    if (v.roles.includes("country_admin") && !v.countryCode) {
      ctx.addIssue({ code: "custom", path: ["countryCode"], message: "Country admins need a country" });
    }
    if (v.roles.includes("office_manager") && !v.officeId) {
      ctx.addIssue({ code: "custom", path: ["officeId"], message: "Office managers need an office" });
    }
    if (v.officeId && v.countryCode) {
      const c = officeCountry(v.officeId);
      if (c && c !== v.countryCode) {
        ctx.addIssue({ code: "custom", path: ["officeId"], message: "This office is in a different country" });
      }
    }
  });
export type StaffInviteInput = z.input<typeof staffInviteSchema>;
export type StaffInvite = z.output<typeof staffInviteSchema>;

export const revokeInviteSchema = z.object({ inviteId: z.uuid() });
export const removeRoleSchema = z.object({ userRoleId: z.uuid() });

/**
 * Role removal guard: a super admin can't remove their own super_admin role (so the
 * last super admin can never lock everyone out by accident), and only staff roles are
 * managed here.
 */
export function canRemoveRole(
  actorId: string,
  target: { userId: string; role: Role },
): { ok: true } | { ok: false; reason: string } {
  if (!(STAFF_ROLES as readonly string[]).includes(target.role)) {
    return { ok: false, reason: "Only staff roles are managed here." };
  }
  if (target.userId === actorId && target.role === "super_admin") {
    return { ok: false, reason: "You can't remove your own super admin role. Ask another super admin." };
  }
  return { ok: true };
}

/** Invite status for the list. */
export function inviteStatus(
  i: {
    accepted_at: string | null;
    revoked_at: string | null;
    expires_at: string;
    user_id: string | null;
  },
  now = Date.now(),
): "accepted" | "revoked" | "expired" | "account_created" | "pending" {
  if (i.revoked_at) return "revoked";
  if (i.accepted_at) return "accepted";
  if (i.user_id) return "account_created";
  if (new Date(i.expires_at).getTime() <= now) return "expired";
  return "pending";
}

/** Where an invited staff member lands from the email: set a password, then sign in. */
export function inviteRedirectUrl(site: string): string {
  return `${site.replace(/\/+$/, "")}/auth/confirm?next=${encodeURIComponent("/reset-password?invite=1")}`;
}
