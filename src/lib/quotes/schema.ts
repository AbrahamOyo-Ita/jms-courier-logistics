import { z } from "zod";

/**
 * Quick-quote input, shared by the client form and the server action (A4: share Zod
 * schemas). Limits keep input sane; they are not business rules for acceptance,
 * which hub weighing confirms (Phase 5).
 */
export const PARCEL_TYPES = ["document", "parcel", "fragile", "bulk"] as const;
export type ParcelType = (typeof PARCEL_TYPES)[number];

export const PARCEL_TYPE_LABELS: Record<ParcelType, string> = {
  document: "Document / envelope",
  parcel: "Parcel / box",
  fragile: "Fragile parcel",
  bulk: "Bulk cargo",
};

const measure = (label: string, max: number) =>
  z.coerce
    .number({ message: `Enter the ${label}` })
    .positive(`${label[0]!.toUpperCase()}${label.slice(1)} must be more than 0`)
    .max(max, `${label[0]!.toUpperCase()}${label.slice(1)} must be ${max} or less`);

export const quoteRequestSchema = z
  .object({
    originCityId: z.string().min(1, "Choose a pickup city"),
    destinationCityId: z.string().min(1, "Choose a destination city"),
    weightKg: measure("weight", 1000),
    lengthCm: measure("length", 300),
    widthCm: measure("width", 300),
    heightCm: measure("height", 300),
    parcelType: z.enum(PARCEL_TYPES),
  })
  .strict();

export type QuoteRequest = z.infer<typeof quoteRequestSchema>;
export type QuoteFormValues = z.input<typeof quoteRequestSchema>;
