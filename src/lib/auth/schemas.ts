import { z } from "zod";

import { PHONE_COUNTRIES } from "@/lib/phone";
import { PASSWORD_MAX_LENGTH, passwordStrength } from "./password";
import { safeNext } from "./access";

/**
 * Auth form schemas, shared by the client forms (React Hook Form) and the server
 * actions, so both validate the same way (A4).
 */

export const SIGNUP_COUNTRIES = PHONE_COUNTRIES.map((c) => c.code) as [string, ...string[]];

/** Business types offered at signup. Free text is not accepted, to keep reporting clean. */
export const BUSINESS_TYPES = [
  "sole_proprietor",
  "limited_company",
  "partnership",
  "ngo",
  "government",
  "other",
] as const;
export const BUSINESS_TYPE_LABELS: Record<(typeof BUSINESS_TYPES)[number], string> = {
  sole_proprietor: "Sole proprietor / business name",
  limited_company: "Limited company",
  partnership: "Partnership",
  ngo: "NGO or charity",
  government: "Government or public body",
  other: "Other",
};

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email is too long")
  .pipe(z.email({ message: "Enter a valid email address" }));

/** E.164, as produced by PhoneInput (`value.e164`). */
export const e164 = z
  .string({ message: "Enter a valid phone number" })
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/, "Enter a valid phone number");

const name = z.string().trim().min(2, "Enter your full name").max(120, "Name must be 120 characters or less");

/** A strong password; `context` fields (email, name) are checked so personal words are refused. */
function strongPassword<T extends { password: string; email?: string; fullName?: string }>(schema: z.ZodType<T>) {
  return schema.superRefine((v, ctx) => {
    const s = passwordStrength(v.password, [v.email ?? "", v.fullName ?? ""]);
    if (!s.acceptable) {
      ctx.addIssue({ code: "custom", path: ["password"], message: s.feedback[0] ?? "Choose a stronger password" });
    }
  });
}

const password = z.string().min(1, "Enter a password").max(PASSWORD_MAX_LENGTH, "Password is too long");

const nextField = z
  .string()
  .optional()
  .transform((v) => safeNext(v) ?? undefined);

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password").max(PASSWORD_MAX_LENGTH),
  next: nextField,
});
export type LoginInput = z.input<typeof loginSchema>;

export const phoneLoginSchema = z.object({ phone: e164, next: nextField });
export const otpSchema = z.object({
  phone: e164,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code"),
  next: nextField,
});

const personalBase = z.object({
  fullName: name,
  email,
  phone: e164,
  password,
  countryCode: z.enum(SIGNUP_COUNTRIES, { message: "Choose your country" }),
  city: z.string().trim().min(2, "Enter your city").max(120),
  acceptTerms: z.literal(true, { message: "Accept the terms to continue" }),
  next: nextField,
  /** Honeypot: bots fill it, people never see it. */
  website: z.string().max(0).optional().default(""),
});

export const personalSignupSchema = strongPassword(personalBase);
export type PersonalSignupInput = z.input<typeof personalSignupSchema>;

export const businessSignupSchema = strongPassword(
  personalBase.extend({
    businessName: z.string().trim().min(2, "Enter the registered business name").max(160),
    businessType: z.enum(BUSINESS_TYPES, { message: "Choose a business type" }),
    registrationNumber: z
      .string()
      .trim()
      .max(60)
      .optional()
      .transform((v) => (v ? v.toUpperCase() : undefined)),
    businessAddress: z.string().trim().min(5, "Enter the business address").max(300),
  }),
);
export type BusinessSignupInput = z.input<typeof businessSignupSchema>;

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = strongPassword(
  z
    .object({ password, confirm: z.string(), email: z.string().optional() })
    .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match" }),
);

export const changePasswordSchema = strongPassword(
  z
    .object({
      current: z.string().min(1, "Enter your current password"),
      password,
      confirm: z.string(),
      email: z.string().optional(),
    })
    .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match" })
    .refine((v) => v.password !== v.current, {
      path: ["password"],
      message: "Choose a password you haven't used here",
    }),
);

export const totpCodeSchema = z.object({
  factorId: z.string().min(1),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code from your authenticator app"),
  next: nextField,
});

/** Notification event groups and channels (A5 rule 5: per-user preferences). */
export const NOTIFICATION_GROUPS = [
  "shipment_updates",
  "delivery_day",
  "trip_updates",
  "payments",
  "promotions",
] as const;
export const NOTIFICATION_CHANNELS = ["in_app", "push", "sms", "email"] as const;
export type NotificationPrefs = Record<
  (typeof NOTIFICATION_GROUPS)[number],
  Record<(typeof NOTIFICATION_CHANNELS)[number], boolean>
>;

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  shipment_updates: { in_app: true, push: true, sms: true, email: true },
  delivery_day: { in_app: true, push: true, sms: true, email: false },
  trip_updates: { in_app: true, push: true, sms: true, email: true },
  payments: { in_app: true, push: false, sms: false, email: true },
  promotions: { in_app: true, push: false, sms: false, email: false },
};

const channelPrefs = z.object(
  Object.fromEntries(NOTIFICATION_CHANNELS.map((c) => [c, z.boolean()])) as Record<
    (typeof NOTIFICATION_CHANNELS)[number],
    z.ZodBoolean
  >,
);
export const notificationPrefsSchema = z
  .object(
    Object.fromEntries(NOTIFICATION_GROUPS.map((g) => [g, channelPrefs])) as Record<
      (typeof NOTIFICATION_GROUPS)[number],
      typeof channelPrefs
    >,
  )
  // In-app is always on: it is the record of every milestone.
  .transform(
    (p) => Object.fromEntries(Object.entries(p).map(([g, c]) => [g, { ...c, in_app: true }])) as NotificationPrefs,
  );

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default("Home"),
  contactName: name,
  phone: e164,
  line1: z.string().trim().min(3, "Enter the street address").max(200),
  line2: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v) => v || undefined),
  city: z.string().trim().min(1, "Enter the city").max(120),
  region: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => v || undefined),
  countryCode: z.enum(SIGNUP_COUNTRIES, { message: "Choose a country" }),
});
export type AddressInput = z.input<typeof addressSchema>;

/** Result shape every auth server action returns. */
export type AuthActionResult =
  | { status: "ok"; redirectTo?: string; message?: string }
  | { status: "invalid"; fieldErrors: Record<string, string[] | undefined>; message?: string }
  | { status: "error"; message: string; code?: string }
  | { status: "rate_limited"; message: string; retryAfterSeconds: number }
  | { status: "unavailable"; message: string };
