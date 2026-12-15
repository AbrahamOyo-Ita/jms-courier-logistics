import { z } from "zod";

import { BUSINESS_TYPES, SIGNUP_COUNTRIES, e164, email } from "@/lib/auth/schemas";
import type { MissingTarget } from "./missing";

/**
 * Courier and freight company application (BUILD_PROMPT Phase 2 rule 4). The company
 * itself is an `organizations` row (kind partner) created by start_partner_application();
 * the application row holds company extras, service areas, routes, fleet and contact.
 */

export const COURIER_STEP_IDS = [
  "company",
  "licence",
  "areas",
  "fleet",
  "contact",
  "bank",
  "consent",
  "review",
] as const;
export type CourierStepId = (typeof COURIER_STEP_IDS)[number];

export const COURIER_STEPS: { id: CourierStepId; label: string; title: string; description: string }[] = [
  {
    id: "company",
    label: "Company",
    title: "Company details",
    description: "The registered business that will work with JMS.",
  },
  {
    id: "licence",
    label: "Licence",
    title: "Operating licence",
    description: "Your courier or freight licence, and insurance if you have it.",
  },
  {
    id: "areas",
    label: "Coverage",
    title: "Service areas and routes",
    description: "The cities you cover and the lanes you run.",
  },
  { id: "fleet", label: "Fleet", title: "Fleet summary", description: "Roughly how many vehicles you operate." },
  {
    id: "contact",
    label: "Contact",
    title: "Contact person",
    description: "Who the JMS partner team should talk to.",
  },
  {
    id: "bank",
    label: "Payouts",
    title: "Payout account",
    description: "Settlements are paid to the company's bank account. We check it with the bank.",
  },
  { id: "consent", label: "Consent", title: "Consent", description: "Read and agree before you submit." },
  {
    id: "review",
    label: "Review",
    title: "Review and submit",
    description: "Check everything, then send it to the JMS partner team.",
  },
];

export function isCourierStep(v: unknown): v is CourierStepId {
  return typeof v === "string" && (COURIER_STEP_IDS as readonly string[]).includes(v);
}

const optionalText = (max: number, msg: string) =>
  z
    .string()
    .trim()
    .max(max, msg)
    .optional()
    .transform((v) => (v ? v : undefined));

export const courierCompanySchema = z.object({
  name: z.string().trim().min(2, "Enter the company name").max(160, "Name must be 160 characters or less"),
  countryCode: z.enum(SIGNUP_COUNTRIES, { message: "Choose a country" }),
  businessType: z.enum(BUSINESS_TYPES, { message: "Choose a business type" }),
  registrationNumber: z
    .string()
    .trim()
    .min(2, "Enter the registration number (for example, RC 1234567)")
    .max(60, "Registration number must be 60 characters or less"),
  address: z.string().trim().min(8, "Enter the registered address").max(300, "Address must be 300 characters or less"),
  operatingLicenceNumber: optionalText(60, "Licence number must be 60 characters or less"),
  yearEstablished: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine((v) => v === undefined || (/^\d{4}$/.test(v) && Number(v) >= 1900 && Number(v) <= 2100), {
      message: "Enter a year, for example 2015",
    }),
  website: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine((v) => v === undefined || /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(v), {
      message: "Enter a full web address, starting https://",
    }),
});
export type CourierCompany = z.output<typeof courierCompanySchema>;
export type CourierCompanyInput = z.input<typeof courierCompanySchema>;

export const ROUTE_MODES = ["road", "air", "sea"] as const;
export type RouteMode = (typeof ROUTE_MODES)[number];

const cityId = z
  .string()
  .trim()
  .regex(/^[a-z0-9-]{1,60}$/, "Choose a city");

export const courierRouteSchema = z
  .object({
    originCityId: cityId,
    destinationCityId: cityId,
    modes: z.array(z.enum(ROUTE_MODES)).min(1, "Pick at least one mode").max(3),
  })
  .refine((r) => r.originCityId !== r.destinationCityId, {
    path: ["destinationCityId"],
    message: "Origin and destination must differ",
  });
export type CourierRoute = z.infer<typeof courierRouteSchema>;

export const courierAreasSchema = z
  .object({
    serviceAreas: z.array(cityId).min(1, "Choose at least one city you cover").max(60),
    routes: z.array(courierRouteSchema).max(30, "Add up to 30 routes; tell us about the rest in your fleet notes"),
  })
  .superRefine((v, ctx) => {
    const seen = new Set<string>();
    v.routes.forEach((r, i) => {
      const key = `${r.originCityId}>${r.destinationCityId}`;
      if (seen.has(key))
        ctx.addIssue({
          code: "custom",
          path: ["routes", i, "destinationCityId"],
          message: "This route is listed twice",
        });
      seen.add(key);
    });
    if (new Set(v.serviceAreas).size !== v.serviceAreas.length)
      ctx.addIssue({ code: "custom", path: ["serviceAreas"], message: "A city is listed twice" });
  });
export type CourierAreas = z.infer<typeof courierAreasSchema>;

const count = z.coerce
  .number({ message: "Enter a number" })
  .int("Enter a whole number")
  .min(0, "Can't be negative")
  .max(100_000, "That's more than we can record here");

export const courierFleetSchema = z
  .object({
    motorcycles: count,
    vans: count,
    trucks: count,
    other: count,
    notes: z
      .string()
      .trim()
      .max(500, "Notes must be 500 characters or less")
      .optional()
      .transform((v) => v ?? ""),
  })
  .refine((f) => f.motorcycles + f.vans + f.trucks + f.other > 0 || f.notes.length >= 10, {
    path: ["notes"],
    message: "Add your vehicle counts, or tell us how you move goods (for example, subcontracted trucks)",
  });
export type CourierFleet = z.output<typeof courierFleetSchema>;
export type CourierFleetInput = z.input<typeof courierFleetSchema>;

export const courierContactSchema = z.object({
  name: z.string().trim().min(2, "Enter the contact's full name").max(120, "Name must be 120 characters or less"),
  role: z.string().trim().min(2, "Enter their role, for example Operations Manager").max(80),
  email,
  phone: e164,
});
export type CourierContact = z.infer<typeof courierContactSchema>;

export const courierConsentSchema = z.object({
  dataProcessing: z.literal(true, { message: "Please agree to continue" }),
  accuracy: z.literal(true, { message: "Please agree to continue" }),
  standards: z.literal(true, { message: "Please agree to continue" }),
});
export type CourierConsent = z.infer<typeof courierConsentSchema>;

const orgId = z.uuid({ message: "Save your company details first" });

export const courierSaveSchema = z.discriminatedUnion("step", [
  z.object({
    step: z.literal("company"),
    organizationId: orgId.optional(),
    values: courierCompanySchema,
    next: z.enum(COURIER_STEP_IDS),
  }),
  z.object({
    step: z.literal("areas"),
    organizationId: orgId,
    values: courierAreasSchema,
    next: z.enum(COURIER_STEP_IDS),
  }),
  z.object({
    step: z.literal("fleet"),
    organizationId: orgId,
    values: courierFleetSchema,
    next: z.enum(COURIER_STEP_IDS),
  }),
  z.object({
    step: z.literal("contact"),
    organizationId: orgId,
    values: courierContactSchema,
    next: z.enum(COURIER_STEP_IDS),
  }),
  z.object({
    step: z.literal("consent"),
    organizationId: orgId,
    values: courierConsentSchema,
    next: z.enum(COURIER_STEP_IDS),
  }),
  z.object({
    step: z.enum(["licence", "bank", "review"]),
    organizationId: orgId,
    values: z.object({}).optional(),
    next: z.enum(COURIER_STEP_IDS),
  }),
]);
export type CourierSaveInput = z.input<typeof courierSaveSchema>;
export type CourierSave = z.output<typeof courierSaveSchema>;

/** Only the partner_applications columns the company admin is granted. */
export type CourierApplicationPatch = {
  company?: Record<string, string>;
  service_areas?: string[];
  routes?: { origin_city: string; destination_city: string; modes: RouteMode[] }[];
  fleet?: { motorcycles: number; vans: number; trucks: number; other: number; notes: string };
  contact?: { name: string; role: string; email: string; phone: string };
  current_step: CourierStepId;
  consent_at?: string;
};

/** The organizations columns the admin may edit while the company is a draft. */
export type CourierOrgPatch = { name: string; business_type: string; registration_number: string; address: string };

export function courierStepPatch(input: CourierSave, now: Date): CourierApplicationPatch {
  const patch: CourierApplicationPatch = { current_step: input.next };
  switch (input.step) {
    case "company": {
      const company: Record<string, string> = {};
      if (input.values.operatingLicenceNumber) company.operating_licence_number = input.values.operatingLicenceNumber;
      if (input.values.yearEstablished) company.year_established = input.values.yearEstablished;
      if (input.values.website) company.website = input.values.website;
      patch.company = company;
      break;
    }
    case "areas":
      patch.service_areas = input.values.serviceAreas;
      patch.routes = input.values.routes.map((r) => ({
        origin_city: r.originCityId,
        destination_city: r.destinationCityId,
        modes: [...new Set(r.modes)],
      }));
      break;
    case "fleet":
      patch.fleet = { ...input.values };
      break;
    case "contact":
      patch.contact = { ...input.values };
      break;
    case "consent":
      patch.consent_at = now.toISOString();
      break;
  }
  return patch;
}

export function courierOrgPatch(c: CourierCompany): CourierOrgPatch {
  return { name: c.name, business_type: c.businessType, registration_number: c.registrationNumber, address: c.address };
}

export type CourierDraftValues = {
  company?: Partial<CourierCompanyInput>;
  areas?: Partial<CourierAreas>;
  fleet?: Partial<CourierFleetInput>;
  contact?: Partial<CourierContact>;
  consent?: Partial<CourierConsent>;
};

export type CourierRows = {
  org: {
    name: string;
    country_code: string;
    business_type: string | null;
    registration_number: string | null;
    address: string | null;
  };
  app: {
    company: Record<string, unknown> | null;
    service_areas: string[] | null;
    routes: unknown;
    fleet: Record<string, unknown> | null;
    contact: Record<string, unknown> | null;
    consent_at: string | null;
  } | null;
};

const s = (v: unknown) => (typeof v === "string" ? v : undefined);
const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

export function courierRowsToDraft({ org, app }: CourierRows): CourierDraftValues {
  const company = app?.company ?? {};
  const out: CourierDraftValues = {
    company: {
      name: org.name,
      countryCode: org.country_code,
      businessType: (org.business_type ?? undefined) as CourierCompanyInput["businessType"] | undefined,
      registrationNumber: org.registration_number ?? undefined,
      address: org.address ?? undefined,
      operatingLicenceNumber: s(company.operating_licence_number),
      yearEstablished: s(company.year_established),
      website: s(company.website),
    },
  };
  if (!app) return out;
  const routes = Array.isArray(app.routes)
    ? (app.routes as Record<string, unknown>[]).flatMap((r) => {
        const o = s(r?.origin_city);
        const d = s(r?.destination_city);
        const modes = Array.isArray(r?.modes)
          ? (r.modes as unknown[]).filter((m): m is RouteMode => (ROUTE_MODES as readonly unknown[]).includes(m))
          : [];
        return o && d ? [{ originCityId: o, destinationCityId: d, modes }] : [];
      })
    : [];
  if ((app.service_areas?.length ?? 0) > 0 || routes.length)
    out.areas = { serviceAreas: app.service_areas ?? [], routes };
  const f = app.fleet ?? {};
  if (Object.keys(f).length) {
    out.fleet = {
      motorcycles: n(f.motorcycles) ?? 0,
      vans: n(f.vans) ?? 0,
      trucks: n(f.trucks) ?? 0,
      other: n(f.other) ?? 0,
      notes: s(f.notes) ?? "",
    };
  }
  const c = app.contact ?? {};
  if (Object.keys(c).length) out.contact = { name: s(c.name), role: s(c.role), email: s(c.email), phone: s(c.phone) };
  if (app.consent_at) out.consent = { dataProcessing: true, accuracy: true, standards: true };
  return out;
}

/** "Application incomplete: …" codes from submit_partner_application() → steps. */
export const COURIER_MISSING: Record<string, MissingTarget & { step: CourierStepId }> = {
  company: { step: "company", label: "Save your company details" },
  service_areas: { step: "areas", label: "Choose the cities you cover" },
  contact: { step: "contact", label: "Add a contact person with a phone number" },
  fleet: { step: "fleet", label: "Add your fleet summary" },
  bank: { step: "bank", label: "Verify the payout bank account" },
  consent: { step: "consent", label: "Give your consent" },
  operating_licence: { step: "licence", label: "Upload your operating licence" },
};

/** What is still missing, for the review screen (the database checks again on submit). */
export function courierOutstanding(input: {
  organizationId: string | null;
  values: CourierDraftValues;
  documents: readonly string[];
  payoutVerified: boolean;
  /** Without live accounts there is no company record; judge the form values only. */
  live: boolean;
}): string[] {
  const { values, documents, payoutVerified } = input;
  const out: string[] = [];
  if ((input.live && !input.organizationId) || !courierCompanySchema.safeParse(values.company ?? {}).success)
    out.push("company");
  if (!documents.includes("operating_licence")) out.push("operating_licence");
  if (!courierAreasSchema.safeParse(values.areas ?? {}).success) out.push("service_areas");
  if (!courierFleetSchema.safeParse(values.fleet ?? {}).success) out.push("fleet");
  if (!courierContactSchema.safeParse(values.contact ?? {}).success) out.push("contact");
  if (!payoutVerified) out.push("bank");
  if (!courierConsentSchema.safeParse(values.consent ?? {}).success) out.push("consent");
  return out;
}
