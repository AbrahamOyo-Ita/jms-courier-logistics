import { fromLagosInput } from "@/lib/dates/calendar";
import { z } from "zod";

import { MODES } from "./modes";

/** Shared by forms and server actions (A4: one Zod schema on both sides). */
const phone = z
  .string()
  .trim()
  .regex(/^\+[1-9][0-9]{7,14}$/, "Use the international format, e.g. +2348012345678");
const name = z.string().trim().min(2, "Enter the full name").max(120);
const mode = z.enum(MODES);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date");

export const ID_TYPES = ["nin", "international_passport", "drivers_licence", "voters_card", "ghana_card"] as const;
export const ID_TYPE_LABEL: Record<(typeof ID_TYPES)[number], string> = {
  nin: "NIN",
  international_passport: "International passport",
  drivers_licence: "Driver's licence",
  voters_card: "Voter's card",
  ghana_card: "Ghana Card",
};

export const rideSearchSchema = z.object({
  mode: mode.default("road"),
  from: z.string().min(1, "Choose where you're leaving from"),
  to: z.string().min(1, "Choose your destination"),
  date: isoDate,
  passengers: z.coerce.number().int().min(1).max(10).default(1),
});
export type RideSearch = z.infer<typeof rideSearchSchema>;

/** Services without a seat map (scheduled flights): JMS assigns the seats. */
export const holdAnySeatsSchema = z.object({
  tripId: z.uuid(),
  count: z.coerce.number().int().min(1, "Book at least one seat").max(10, "Book up to 10 seats at a time"),
});

export const holdSeatsSchema = z.object({
  tripId: z.uuid(),
  seats: z.array(z.string().min(1).max(8)).min(1, "Choose at least one seat").max(10),
});

export const passengerSchema = z.object({
  seat: z.string().min(1).max(8),
  name,
  type: z.enum(["adult", "child", "infant"]),
  phone: phone.optional().or(z.literal("")),
  idType: z.enum(ID_TYPES).optional().or(z.literal("")),
  idLast4: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{4}$/, "Last 4 characters of the ID")
    .optional()
    .or(z.literal("")),
  emergencyName: name,
  emergencyPhone: phone,
});
export type PassengerInput = z.infer<typeof passengerSchema>;

export const confirmBookingSchema = z.object({
  holdId: z.uuid(),
  passengers: z.array(passengerSchema).min(1).max(10),
  luggageKg: z.coerce.number().min(0).max(1000).default(0),
  luggagePieces: z.coerce.number().int().min(0).max(50).default(0),
  idempotencyKey: z.string().min(8).max(100),
  termsAccepted: z.literal(true, { error: "Accept the terms of carriage" }),
});

export const cancelTicketSchema = z.object({ ticketId: z.uuid(), reason: z.string().trim().min(3).max(500) });

export const ratingSchema = z.object({
  bookingId: z.uuid(),
  professionalism: z.coerce.number().int().min(1).max(5),
  punctuality: z.coerce.number().int().min(1).max(5),
  safety: z.coerce.number().int().min(1).max(5),
  cleanliness: z.coerce.number().int().min(1).max(5),
  service: z.coerce.number().int().min(1).max(5),
  overall: z.coerce.number().int().min(1).max(5),
  review: z.string().trim().max(2000).optional(),
});

export const COMPLAINT_CATEGORIES = [
  "driver_conduct",
  "punctuality",
  "vehicle_condition",
  "overcharging",
  "lost_item",
  "other",
] as const;
export const INCIDENT_CATEGORIES = [
  "accident",
  "reckless_driving",
  "harassment",
  "medical",
  "security",
  "other",
] as const;
export const CASE_CATEGORY_LABEL: Record<string, string> = {
  driver_conduct: "Driver conduct",
  punctuality: "Late departure or arrival",
  vehicle_condition: "Vehicle condition",
  overcharging: "Overcharging",
  lost_item: "Lost item",
  harassment: "Harassment",
  accident: "Accident",
  reckless_driving: "Reckless driving",
  medical: "Medical emergency",
  security: "Security threat",
  other: "Other",
};

export const caseSchema = z
  .object({
    bookingId: z.uuid(),
    kind: z.enum(["complaint", "safety_incident"]),
    category: z.enum([...COMPLAINT_CATEGORIES, ...INCIDENT_CATEGORIES] as [string, ...string[]]),
    description: z.string().trim().min(10, "Tell us what happened (at least 10 characters)").max(4000),
    /** Typed as Lagos time. */
    occurredAt: z
      .string()
      .refine((v) => fromLagosInput(v) !== null, "Choose the date and time it happened")
      .optional(),
  })
  .refine(
    (v) =>
      v.kind === "complaint"
        ? (COMPLAINT_CATEGORIES as readonly string[]).includes(v.category)
        : (INCIDENT_CATEGORIES as readonly string[]).includes(v.category),
    { message: "Choose a category", path: ["category"] },
  );

const address = z.object({
  name,
  phone,
  line1: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(120),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
});

export const luggageSchema = z.object({
  bookingId: z.uuid(),
  pieces: z
    .array(
      z.object({
        description: z.string().trim().min(3).max(200),
        weightKg: z.coerce.number().positive().max(200),
        lengthCm: z.coerce.number().positive().max(300),
        widthCm: z.coerce.number().positive().max(300),
        heightCm: z.coerce.number().positive().max(300),
      }),
    )
    .min(1)
    .max(20),
  collection: address,
  destination: address,
  preferredTime: z.string().trim().max(60).optional(),
});
export type LuggageInput = z.infer<typeof luggageSchema>;

// ------------------------------------------------------------------------------------
// Operators, drivers and fleet
// ------------------------------------------------------------------------------------
export const operatorApplicationSchema = z.object({
  partnerType: z.enum(["operator", "airline", "travel_partner"]).default("operator"),
  companyName: z.string().trim().min(2).max(160),
  registrationNumber: z.string().trim().min(3).max(60),
  countryCode: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .default("NG"),
  address: z.string().trim().min(5).max(300),
  modes: z.array(mode).min(1, "Choose at least one mode"),
  operatingLicenceNumber: z.string().trim().min(3).max(80),
  insuranceProvider: z.string().trim().min(2).max(120),
  insurancePolicyNumber: z.string().trim().min(3).max(80),
  insuranceExpiresOn: isoDate,
  contactName: name,
  contactPhone: phone,
  contactEmail: z.email(),
  payoutBankName: z.string().trim().min(2).max(120),
  payoutAccountNumber: z.string().regex(/^[0-9]{10}$/, "10-digit NUBAN account number"),
  payoutAccountName: z.string().trim().min(2).max(120),
  consent: z.literal(true, { error: "Confirm the details are correct" }),
});

export const driverApplicationSchema = z.object({
  operatorId: z.uuid().optional().or(z.literal("")),
  fullName: name,
  phone,
  modes: z.array(mode).min(1),
  licenceNumber: z.string().trim().min(3).max(40),
  licenceClass: z.string().trim().max(20).optional(),
  licenceExpiresOn: isoDate,
  emergencyName: name,
  emergencyPhone: phone,
  consent: z.literal(true, { error: "Confirm the details are correct" }),
});

export const vehicleSchema = z.object({
  mode,
  kind: z.enum(["car", "minibus", "bus", "coach", "boat", "ferry", "aircraft"]),
  makeModel: z.string().trim().min(2).max(120),
  registration: z.string().trim().toUpperCase().min(2).max(30),
  name: z.string().trim().max(80).optional(),
  seatLayoutId: z.uuid(),
  amenities: z.array(z.string().max(40)).max(12).default([]),
  hasGps: z.boolean().default(false),
  /** Multipurpose vessels and vehicles that also carry cargo (client decision §2). */
  cargoCapacityKg: z.preprocess(
    (v) => (v === "" || v === null ? undefined : v),
    z.coerce.number().int().min(1).max(100_000_000).optional(),
  ),
});

export const DOCUMENT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
export const documentMetaSchema = z.object({
  subjectType: z.enum(["operator", "vehicle", "driver", "route"]),
  subjectId: z.uuid(),
  kind: z.string().regex(/^[a-z_]{3,40}$/),
  number: z.string().trim().max(80).optional(),
  expiresOn: isoDate.optional().or(z.literal("")),
});

export const terminalSchema = z.object({
  mode,
  name: z.string().trim().min(2).max(120),
  cityId: z.string().min(1),
  address: z.string().trim().min(3).max(300),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,8}$/)
    .optional()
    .or(z.literal("")),
  hours: z.string().trim().max(200).optional(),
});

export const transportRouteSchema = z
  .object({
    serviceId: z.string().regex(/^[a-z]+_[a-z]{2}$/),
    originTerminalId: z.uuid(),
    destinationTerminalId: z.uuid(),
    distanceKm: z.coerce.number().int().min(1).max(20000).optional(),
    durationMinutes: z.coerce.number().int().min(5).max(4320),
  })
  .refine((v) => v.originTerminalId !== v.destinationTerminalId, {
    message: "Choose two different terminals",
    path: ["destinationTerminalId"],
  });

export const policyTierSchema = z.object({
  min_hours: z.coerce.number().min(0).max(720),
  fee_bps: z.coerce.number().int().min(0).max(10000),
});

const optionalInt = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v === null ? undefined : v), z.coerce.number().int().min(min).max(max).optional());
const optionalUuid = z.preprocess((v) => (v === "" || v === null ? undefined : v), z.uuid().optional());

/**
 * A fare for one route, operator and seat class. Commission and cancellation policy are
 * optional overrides: by default they come from the operator's agreement (client
 * decision §7) and the jurisdiction's policy (§5). Nothing commercial is hardcoded.
 */
export const fareRuleSchema = z
  .object({
    routeId: z.uuid(),
    operatorId: z.uuid(),
    seatClass: z
      .string()
      .regex(/^[a-z_]{3,20}$/)
      .default("standard"),
    currency: z.enum(["NGN", "GHS"]),
    adultFareMinor: z.coerce.number().int().positive(),
    childFareBps: z.coerce.number().int().min(0).max(10000),
    infantFareMinor: z.coerce.number().int().min(0),
    freeLuggageKg: z.coerce.number().int().min(0).max(200),
    excessLuggagePerKgMinor: z.coerce.number().int().min(0),
    maxLuggageKgPerPassenger: optionalInt(1, 500),
    commissionBps: optionalInt(0, 10000),
    cancellationPolicyId: optionalUuid,
    confirmed: z.boolean(),
  })
  .refine((v) => v.maxLuggageKgPerPassenger === undefined || v.maxLuggageKgPerPassenger >= v.freeLuggageKg, {
    message: "The luggage ceiling can't be below the free allowance",
    path: ["maxLuggageKgPerPassenger"],
  });

/** §6: operators set their own excess luggage charges without taking the fare off sale. */
export const luggageTermsSchema = z
  .object({
    fareRuleId: z.uuid(),
    freeLuggageKg: z.coerce.number().int().min(0).max(200),
    excessLuggagePerKgMinor: z.coerce.number().int().min(0),
    maxLuggageKgPerPassenger: optionalInt(1, 500),
  })
  .refine((v) => v.maxLuggageKgPerPassenger === undefined || v.maxLuggageKgPerPassenger >= v.freeLuggageKg, {
    message: "The luggage ceiling can't be below the free allowance",
    path: ["maxLuggageKgPerPassenger"],
  });

export const PARTNER_TYPES = ["operator", "airline", "travel_partner", "jms_fleet"] as const;
export type PartnerType = (typeof PARTNER_TYPES)[number];
export const PARTNER_TYPE_LABEL: Record<PartnerType, string> = {
  operator: "Partner operator",
  airline: "Airline",
  travel_partner: "Accredited travel partner",
  jms_fleet: "JMS-owned fleet",
};

export const agreementSchema = z.object({
  id: optionalUuid,
  operatorId: z.uuid(),
  mode,
  commissionBps: z.coerce.number().int().min(0).max(10000),
  cancellationPolicyId: optionalUuid,
  effectiveFrom: isoDate,
  endsOn: isoDate.optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional(),
  activate: z.boolean().default(false),
});

export const cancellationPolicySchema = z.object({
  id: optionalUuid,
  name: z.string().trim().min(3).max(120),
  mode: z.enum(MODES).optional().or(z.literal("")),
  countryCode: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .default("NG"),
  tiers: z.array(policyTierSchema).max(8),
  refundApproval: z.enum(["manual", "auto"]),
  regulationNote: z.string().trim().max(2000).optional(),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const serviceChargeSchema = z
  .object({
    id: optionalUuid,
    label: z.string().trim().min(3).max(80),
    mode: z.enum(MODES).optional().or(z.literal("")),
    countryCode: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .default("NG"),
    operatorId: optionalUuid,
    currency: z.enum(["NGN", "GHS"]),
    flatMinor: z.coerce.number().int().min(0).default(0),
    percentBps: z.coerce.number().int().min(0).max(10000).default(0),
    per: z.enum(["booking", "passenger"]),
    refundable: z.boolean().default(false),
    isActive: z.boolean().default(true),
  })
  .refine((v) => v.flatMinor > 0 || v.percentBps > 0, {
    message: "Set an amount or a percentage",
    path: ["flatMinor"],
  });

export const requiredDocumentSchema = z.object({
  id: optionalUuid,
  subjectType: z.enum(["operator", "vehicle", "driver", "route"]),
  mode,
  countryCode: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .default("NG"),
  kind: z.string().regex(/^[a-z_]{3,40}$/, "Lowercase letters and underscores, e.g. route_permit"),
  label: z.string().trim().min(3).max(120),
  expires: z.boolean().default(true),
  appliesTo: z.array(z.enum(PARTNER_TYPES)).default([]),
  isActive: z.boolean().default(true),
});

export const serviceSettingsSchema = z.object({
  serviceId: z
    .string()
    .regex(/^[a-z]+_[a-z]{2}$/)
    .optional(),
  mode,
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  name: z.string().trim().min(3).max(120),
  seatSelection: z.boolean(),
  crewManaged: z.boolean(),
  requiresPassengerId: z.boolean(),
  allowedPartnerTypes: z.array(z.enum(PARTNER_TYPES)).min(1, "Choose at least one partner type"),
});

export const integrationSchema = z.object({
  operatorId: z.uuid(),
  mode,
  purpose: z.enum(["status", "schedule", "booking"]),
  provider: z.string().regex(/^[a-z0-9_]{2,40}$/),
  secretEnv: z
    .string()
    .regex(/^[A-Z][A-Z0-9_]{2,60}$/, "An environment variable name, e.g. PARTNER_X_API_KEY")
    .optional()
    .or(z.literal("")),
  config: z.string().max(4000).optional(),
  status: z.enum(["inactive", "testing", "active"]),
});

export const staffOperatorSchema = z.object({
  name: z.string().trim().min(2).max(160),
  partnerType: z.enum(PARTNER_TYPES),
  countryCode: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .default("NG"),
  modes: z.array(mode).min(1, "Choose at least one mode"),
  registrationNumber: z.string().trim().max(60).optional(),
  address: z.string().trim().max(300).optional(),
});

export const createTripSchema = z.object({
  routeId: z.uuid(),
  vehicleId: z.uuid(),
  driverId: optionalUuid,
  departureAt: z.string().min(10),
  repeatDays: z.coerce.number().int().min(1).max(30).default(1),
  externalRef: z.string().trim().max(40).optional(),
});

export const tripEventSchema = z.object({
  tripId: z.uuid(),
  status: z.enum([
    "boarding",
    "boarding_completed",
    "departed",
    "in_transit",
    "arrived",
    "completed",
    "cancelled",
    "delayed",
  ]),
  note: z.string().trim().max(1000).optional(),
  delayMinutes: z.coerce.number().int().min(1).max(4320).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

export const locationSchema = z.object({
  tripId: z.uuid(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  heading: z.number().min(0).max(360).nullable().optional(),
  speedKmh: z.number().min(0).max(1200).nullable().optional(),
  accuracyM: z.number().min(0).max(100000).nullable().optional(),
});
