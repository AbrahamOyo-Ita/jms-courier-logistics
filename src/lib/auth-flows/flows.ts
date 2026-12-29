import type { z } from "zod";

import { passwordStrength } from "@/lib/auth/password";
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_GROUPS,
  DEFAULT_NOTIFICATION_PREFS,
  businessSignupSchema,
  type NotificationPrefs,
  type personalSignupSchema,
} from "@/lib/auth/schemas";

/**
 * Pure pieces of the auth flows, kept out of the server actions so they are unit-tested
 * without Supabase.
 */

// ---------------------------------------------------------------------------------
// Signup metadata (read by the database trigger that creates the profile, the role
// and, for businesses, the draft merchant organization).
// ---------------------------------------------------------------------------------

type PersonalData = z.output<typeof personalSignupSchema>;
type BusinessData = z.output<typeof businessSignupSchema>;

export function personalSignupMetadata(d: PersonalData) {
  return {
    full_name: d.fullName,
    phone: d.phone,
    country_code: d.countryCode,
    city: d.city,
    terms_accepted: true,
    account_type: "personal" as const,
  };
}

export function businessSignupMetadata(d: BusinessData) {
  return {
    full_name: d.fullName,
    phone: d.phone,
    country_code: d.countryCode,
    city: d.city,
    terms_accepted: true,
    account_type: "business" as const,
    business_name: d.businessName,
    business_type: d.businessType,
    registration_number: d.registrationNumber ?? null,
    business_address: d.businessAddress,
  };
}

// ---------------------------------------------------------------------------------
// Email link confirmation (/auth/confirm)
// ---------------------------------------------------------------------------------

export const EMAIL_OTP_TYPES = ["signup", "invite", "magiclink", "recovery", "email_change", "email"] as const;
export type EmailOtpType = (typeof EMAIL_OTP_TYPES)[number];

export function parseEmailOtpType(v: string | null | undefined): EmailOtpType | null {
  return (EMAIL_OTP_TYPES as readonly string[]).includes(v ?? "") ? (v as EmailOtpType) : null;
}

/**
 * Fixed destinations for link types that must land on a specific page. Anything else
 * returns null and the caller uses `postLoginPath` with the safe `next`.
 */
export function confirmFixedDestination(type: EmailOtpType): string | null {
  if (type === "recovery") return "/reset-password";
  if (type === "invite") return "/reset-password?invite=1";
  return null;
}

// ---------------------------------------------------------------------------------
// Login lockout
// ---------------------------------------------------------------------------------

/** True on exactly the failure that reaches the limit, so "locked_out" is logged once. */
export function crossedLockout(hitsAfterThisFailure: number, max: number): boolean {
  return hitsAfterThisFailure === max;
}

// ---------------------------------------------------------------------------------
// Resend cooldowns
// ---------------------------------------------------------------------------------

export const RESEND_COOLDOWN_SECONDS = 60;

export function cooldownRemaining(sentAtMs: number | null, nowMs: number, cooldownSeconds = RESEND_COOLDOWN_SECONDS) {
  if (sentAtMs === null) return 0;
  return Math.max(0, Math.ceil((sentAtMs + cooldownSeconds * 1000 - nowMs) / 1000));
}

export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------------
// Business signup steps (Owner → Business, one submit at the end)
// ---------------------------------------------------------------------------------

export const BUSINESS_STEPS = [
  {
    id: "owner",
    label: "Owner",
    description: "Your details",
    fields: ["fullName", "email", "phone", "password"] as const,
  },
  {
    id: "business",
    label: "Business",
    description: "Company details",
    fields: [
      "businessName",
      "businessType",
      "registrationNumber",
      "countryCode",
      "city",
      "businessAddress",
      "acceptTerms",
    ] as const,
  },
] as const;

type StepIndex = 0 | 1;

/**
 * Errors for one step of the business form. Runs the shared schema and keeps only that
 * step's fields. The password rule is checked directly too, because Zod skips the
 * object-level refinement while later steps are still empty.
 */
export function businessStepErrors(step: StepIndex, values: Record<string, unknown>): Record<string, string> {
  const fields = BUSINESS_STEPS[step].fields as readonly string[];
  const out: Record<string, string> = {};
  const res = businessSignupSchema.safeParse(values);
  if (!res.success) {
    for (const issue of res.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (fields.includes(key) && !out[key]) out[key] = issue.message;
    }
  }
  if (fields.includes("password") && !out.password) {
    const s = passwordStrength(String(values.password ?? ""), [
      String(values.email ?? ""),
      String(values.fullName ?? ""),
    ]);
    if (!s.acceptable) out.password = s.feedback[0] ?? "Choose a stronger password";
  }
  return out;
}

/** Which step holds the first of these server-side errors (so the form can jump to it). */
export function stepForErrors(fieldErrors: Record<string, unknown>): StepIndex {
  const keys = Object.keys(fieldErrors);
  return (BUSINESS_STEPS[0].fields as readonly string[]).some((f) => keys.includes(f)) ? 0 : 1;
}

// ---------------------------------------------------------------------------------
// Notification preferences (onboarding)
// ---------------------------------------------------------------------------------

export const NOTIFICATION_GROUP_LABELS: Record<
  (typeof NOTIFICATION_GROUPS)[number],
  { label: string; description: string }
> = {
  shipment_updates: { label: "Shipment updates", description: "Booked, collected, in transit and delivered" },
  delivery_day: { label: "Delivery day", description: "Out for delivery, delivery code and attempts" },
  trip_updates: { label: "Trips", description: "Bookings, boarding, departure, delays and arrival" },
  payments: { label: "Payments and receipts", description: "Payment confirmations, refunds and invoices" },
  promotions: { label: "News and offers", description: "New routes, service news and occasional offers" },
};

export const NOTIFICATION_CHANNEL_LABELS: Record<(typeof NOTIFICATION_CHANNELS)[number], string> = {
  in_app: "In-app",
  push: "Push",
  sms: "SMS",
  email: "Email",
};

/** Merges stored preferences over the defaults (stored rows may be `{}` or partial). */
export function mergeNotificationPrefs(stored: unknown): NotificationPrefs {
  const out = structuredClone(DEFAULT_NOTIFICATION_PREFS);
  if (stored && typeof stored === "object") {
    for (const g of NOTIFICATION_GROUPS) {
      const row = (stored as Record<string, unknown>)[g];
      if (!row || typeof row !== "object") continue;
      for (const c of NOTIFICATION_CHANNELS) {
        const v = (row as Record<string, unknown>)[c];
        if (typeof v === "boolean") out[g][c] = v;
      }
    }
  }
  for (const g of NOTIFICATION_GROUPS) out[g].in_app = true;
  return out;
}

/** Sets one switch. In-app always stays on: it is the record of every milestone. */
export function setNotificationPref(
  prefs: NotificationPrefs,
  group: (typeof NOTIFICATION_GROUPS)[number],
  channel: (typeof NOTIFICATION_CHANNELS)[number],
  value: boolean,
): NotificationPrefs {
  if (channel === "in_app") return prefs;
  return { ...prefs, [group]: { ...prefs[group], [channel]: value } };
}

// ---------------------------------------------------------------------------------
// Onboarding
// ---------------------------------------------------------------------------------

export const ONBOARDING_STEPS = [
  { id: "address", label: "Address", description: "Where you send from" },
  { id: "notifications", label: "Updates", description: "How we reach you" },
  { id: "install", label: "Install", description: "JMS on your phone" },
] as const;

/**
 * Where "Finish" goes, given the normal post-login destination. Businesses that are not
 * yet verified go straight to KYB upload instead of the limited dashboard.
 */
export function onboardingFinishPath(destination: string, merchantApproval: string | undefined): string {
  if (destination === "/biz" && merchantApproval !== "approved") return "/biz/verification";
  return destination;
}

/** Sign-in methods that prove nothing about having just opened an emailed link. */
const NOT_A_LINK = /^(password|totp|mfa\/.*|oauth.*|sso.*|anonymous|web3|token_refresh)$/;

/**
 * True when the session was opened by an emailed link (password reset or invite) within the
 * last hour. Reads Supabase's `amr` list, which may be objects with times or plain names.
 */
export function cameFromEmailLink(
  methods: readonly (string | { method: string; timestamp: number })[],
  now = Date.now(),
): boolean {
  return methods.some((m) =>
    typeof m === "string" ? !NOT_A_LINK.test(m) : !NOT_A_LINK.test(m.method) && now / 1000 - m.timestamp < 60 * 60,
  );
}
