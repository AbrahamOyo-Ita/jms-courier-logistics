import { z } from "zod";

import { e164 } from "@/lib/auth/schemas";
import { isIsoDate, todayIso, type IsoDate } from "@/lib/dates/calendar";
import type { MissingTarget } from "./missing";

/**
 * Rider application (BUILD_PROMPT Phase 2 rule 3): step definitions, per-step schemas
 * and the mapping between form values and the `rider_applications` columns a rider may
 * write (personal, vehicle_type, vehicle_registration, plate_number, service_city_id,
 * current_step, consent_at). Payout fields are written only by the server after a
 * Paystack account check.
 */

export const RIDER_STEP_IDS = [
  "personal",
  "phone",
  "id_card",
  "licence",
  "vehicle",
  "city",
  "bank",
  "selfie",
  "consent",
  "review",
] as const;
export type RiderStepId = (typeof RIDER_STEP_IDS)[number];

export const RIDER_STEPS: { id: RiderStepId; label: string; title: string; description: string }[] = [
  {
    id: "personal",
    label: "Personal",
    title: "About you",
    description: "Your date of birth, home address and someone we can call in an emergency.",
  },
  { id: "phone", label: "Phone", title: "Verify your phone", description: "We send job alerts and codes here." },
  {
    id: "id_card",
    label: "ID",
    title: "Government ID",
    description: "A clear photo or scan of a valid government ID.",
  },
  {
    id: "licence",
    label: "Licence",
    title: "Driver's licence",
    description: "Riders and drivers must hold a valid licence for their vehicle.",
  },
  {
    id: "vehicle",
    label: "Vehicle",
    title: "Your vehicle",
    description: "What you ride or drive, and its registration and plate.",
  },
  { id: "city", label: "City", title: "Where you'll work", description: "Choose the city you'll take jobs in." },
  {
    id: "bank",
    label: "Payouts",
    title: "Payout account",
    description: "Earnings are paid to a bank account in your name. We check it with your bank.",
  },
  { id: "selfie", label: "Selfie", title: "Take a selfie", description: "We compare it with your ID photo." },
  { id: "consent", label: "Consent", title: "Consent", description: "Read and agree before you submit." },
  {
    id: "review",
    label: "Review",
    title: "Review and submit",
    description: "Check everything, then send it to the JMS partner team.",
  },
];

export function isRiderStep(v: unknown): v is RiderStepId {
  return typeof v === "string" && (RIDER_STEP_IDS as readonly string[]).includes(v);
}

/** [PLACEHOLDER: confirm minimum age] with JMS (tracked in the final report). */
export const RIDER_MIN_AGE = 18;
export const RIDER_MIN_AGE_PLACEHOLDER = "[PLACEHOLDER: confirm minimum age]";

/** Whole years between a date of birth and `today` (both YYYY-MM-DD). */
export function ageOn(dob: IsoDate, today: IsoDate): number {
  const [y1, m1, d1] = dob.split("-").map(Number) as [number, number, number];
  const [y2, m2, d2] = today.split("-").map(Number) as [number, number, number];
  let age = y2 - y1;
  if (m2 < m1 || (m2 === m1 && d2 < d1)) age -= 1;
  return age;
}

/** Latest date of birth that is old enough today. */
export function latestDobFor(minAge: number, today: IsoDate): IsoDate {
  const [y, m, d] = today.split("-").map(Number) as [number, number, number];
  // 29 Feb birthdays: fall back to 28 Feb in non-leap years.
  const year = y - minAge;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const day = m === 2 && d === 29 && !leap ? 28 : d;
  return `${String(year).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function riderPersonalSchema(today: IsoDate = todayIso()) {
  return z.object({
    dateOfBirth: z
      .string({ message: "Enter your date of birth" })
      .refine(isIsoDate, "Enter your date of birth")
      .refine((v) => v > "1900-01-01" && v <= today, "Enter a real date of birth")
      .refine((v) => ageOn(v, today) >= RIDER_MIN_AGE, `You must be at least ${RIDER_MIN_AGE} to ride with JMS`),
    homeAddress: z.string().trim().min(8, "Enter your home address").max(200, "Address must be 200 characters or less"),
    emergencyContactName: z
      .string()
      .trim()
      .min(2, "Enter your emergency contact's name")
      .max(120, "Name must be 120 characters or less"),
    emergencyContactPhone: e164,
  });
}
export type RiderPersonal = z.infer<ReturnType<typeof riderPersonalSchema>>;

export const VEHICLE_TYPES = ["motorcycle", "tricycle", "van"] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];
export const VEHICLE_META: Record<VehicleType, { label: string; description: string }> = {
  motorcycle: { label: "Motorcycle", description: "Dispatch bike for parcels and documents across the city." },
  tricycle: { label: "Tricycle (keke)", description: "More room for bulky parcels and multi-drop runs." },
  van: { label: "Van", description: "Large and heavy loads, business pickups and hub transfers." },
};

const plateLike = (label: string, max: number) =>
  z
    .string()
    .trim()
    .toUpperCase()
    .min(3, `Enter the ${label}`)
    .max(max, `${label[0]!.toUpperCase()}${label.slice(1)} must be ${max} characters or less`)
    .regex(/^[A-Z0-9][A-Z0-9 \-/]*$/, `Use letters, numbers, spaces and dashes for the ${label}`);

export const riderVehicleSchema = z.object({
  vehicleType: z.enum(VEHICLE_TYPES, { message: "Choose your vehicle type" }),
  vehicleRegistration: plateLike("registration number", 40),
  plateNumber: plateLike("plate number", 20),
});
export type RiderVehicle = z.infer<typeof riderVehicleSchema>;

export const riderCitySchema = z.object({
  serviceCityId: z
    .string({ message: "Choose a city" })
    .trim()
    .min(1, "Choose a city")
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Choose a city"),
});
export type RiderCity = z.infer<typeof riderCitySchema>;

export const riderConsentSchema = z.object({
  dataProcessing: z.literal(true, { message: "Please agree to continue" }),
  backgroundChecks: z.literal(true, { message: "Please agree to continue" }),
  conduct: z.literal(true, { message: "Please agree to continue" }),
});
export type RiderConsent = z.infer<typeof riderConsentSchema>;

/** Steps whose values are saved to the application row. Other steps only move `current_step`. */
export type RiderSave =
  | { step: "personal"; values: RiderPersonal }
  | { step: "vehicle"; values: RiderVehicle }
  | { step: "city"; values: RiderCity }
  | { step: "consent"; values: RiderConsent };

export function riderSaveSchema(today: IsoDate = todayIso()) {
  return z.discriminatedUnion("step", [
    z.object({ step: z.literal("personal"), values: riderPersonalSchema(today), next: z.enum(RIDER_STEP_IDS) }),
    z.object({ step: z.literal("vehicle"), values: riderVehicleSchema, next: z.enum(RIDER_STEP_IDS) }),
    z.object({ step: z.literal("city"), values: riderCitySchema, next: z.enum(RIDER_STEP_IDS) }),
    z.object({ step: z.literal("consent"), values: riderConsentSchema, next: z.enum(RIDER_STEP_IDS) }),
    z.object({
      step: z.enum(["phone", "id_card", "licence", "bank", "selfie", "review"]),
      values: z.object({}).optional(),
      next: z.enum(RIDER_STEP_IDS),
    }),
  ]);
}
export type RiderSaveInput = z.input<ReturnType<typeof riderSaveSchema>>;

/** Only the columns the applicant is granted. Nothing else can leave this function. */
export type RiderRowPatch = {
  personal?: Record<string, string>;
  vehicle_type?: VehicleType;
  vehicle_registration?: string;
  plate_number?: string;
  service_city_id?: string;
  current_step: RiderStepId;
  consent_at?: string;
};

export function riderStepPatch(input: z.output<ReturnType<typeof riderSaveSchema>>, now: Date): RiderRowPatch {
  const patch: RiderRowPatch = { current_step: input.next };
  switch (input.step) {
    case "personal":
      patch.personal = {
        date_of_birth: input.values.dateOfBirth,
        home_address: input.values.homeAddress,
        emergency_contact_name: input.values.emergencyContactName,
        emergency_contact_phone: input.values.emergencyContactPhone,
      };
      break;
    case "vehicle":
      patch.vehicle_type = input.values.vehicleType;
      patch.vehicle_registration = input.values.vehicleRegistration;
      patch.plate_number = input.values.plateNumber;
      break;
    case "city":
      patch.service_city_id = input.values.serviceCityId;
      break;
    case "consent":
      patch.consent_at = now.toISOString();
      break;
  }
  return patch;
}

/** The draft the wizard works with (also mirrored to localStorage). */
export type RiderDraftValues = {
  personal?: Partial<RiderPersonal>;
  vehicle?: Partial<RiderVehicle>;
  city?: Partial<RiderCity>;
  consent?: Partial<RiderConsent>;
};

export type RiderRow = {
  status: string;
  current_step: string | null;
  personal: Record<string, unknown> | null;
  vehicle_type: string | null;
  vehicle_registration: string | null;
  plate_number: string | null;
  service_city_id: string | null;
  consent_at: string | null;
};

const str = (v: unknown) => (typeof v === "string" ? v : undefined);

export function riderRowToDraft(row: RiderRow): RiderDraftValues {
  const p = row.personal ?? {};
  const out: RiderDraftValues = {};
  const personal = {
    dateOfBirth: str(p.date_of_birth),
    homeAddress: str(p.home_address),
    emergencyContactName: str(p.emergency_contact_name),
    emergencyContactPhone: str(p.emergency_contact_phone),
  };
  if (Object.values(personal).some(Boolean)) out.personal = personal;
  if (row.vehicle_type || row.vehicle_registration || row.plate_number) {
    out.vehicle = {
      vehicleType: (VEHICLE_TYPES as readonly string[]).includes(row.vehicle_type ?? "")
        ? (row.vehicle_type as VehicleType)
        : undefined,
      vehicleRegistration: row.vehicle_registration ?? undefined,
      plateNumber: row.plate_number ?? undefined,
    };
  }
  if (row.service_city_id) out.city = { serviceCityId: row.service_city_id };
  if (row.consent_at) out.consent = { dataProcessing: true, backgroundChecks: true, conduct: true };
  return out;
}

/** "Application incomplete: …" codes from submit_rider_application() → steps. */
export const RIDER_MISSING: Record<string, MissingTarget & { step: RiderStepId }> = {
  personal: { step: "personal", label: "Add your personal details" },
  phone: { step: "phone", label: "Verify your phone number" },
  vehicle: { step: "vehicle", label: "Add your vehicle type and plate number" },
  vehicle_registration: { step: "vehicle", label: "Add your vehicle registration number" },
  service_city: { step: "city", label: "Choose your service city" },
  bank: { step: "bank", label: "Verify your payout bank account" },
  consent: { step: "consent", label: "Give your consent" },
  id_card: { step: "id_card", label: "Upload your government ID" },
  drivers_licence: { step: "licence", label: "Upload your driver's licence" },
  selfie: { step: "selfie", label: "Take your selfie" },
};

/**
 * What is still missing, worked out in the browser for the review screen (the
 * database checks again on submit). Codes match RIDER_MISSING, in step order.
 */
export function riderOutstanding(input: {
  values: RiderDraftValues;
  documents: readonly string[];
  payoutVerified: boolean;
  phoneVerified: boolean;
  today?: IsoDate;
}): string[] {
  const { values, documents, payoutVerified, phoneVerified } = input;
  const out: string[] = [];
  if (!riderPersonalSchema(input.today).safeParse(values.personal ?? {}).success) out.push("personal");
  if (!phoneVerified) out.push("phone");
  if (!documents.includes("id_card")) out.push("id_card");
  if (!documents.includes("drivers_licence")) out.push("drivers_licence");
  if (!riderVehicleSchema.safeParse(values.vehicle ?? {}).success) out.push("vehicle");
  if (!riderCitySchema.safeParse(values.city ?? {}).success) out.push("service_city");
  if (!payoutVerified) out.push("bank");
  if (!documents.includes("selfie")) out.push("selfie");
  if (!riderConsentSchema.safeParse(values.consent ?? {}).success) out.push("consent");
  return out;
}
