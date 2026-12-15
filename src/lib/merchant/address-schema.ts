import { z } from "zod";

/** One saved address (personal or business address book). */
export const addressSchema = z.object({
  label: z.string().trim().min(1).max(40),
  contactName: z.string().trim().min(1).max(120),
  phone: z.string().regex(/^\+[1-9][0-9]{7,14}$/, "Use international format, e.g. +2348012345678."),
  email: z.email().max(320).optional().or(z.literal("")),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().min(1).max(120),
  region: z.string().trim().max(120).optional().or(z.literal("")),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  postalCode: z.string().trim().max(20).optional().or(z.literal("")),
  isDefault: z.boolean().optional(),
});
export type AddressInput = z.input<typeof addressSchema>;
