import { z } from "zod";
import { SERVICE_TIERS } from "@/lib/network/types";

const address = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().regex(/^\+[1-9][0-9]{7,14}$/),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(120),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
});

const item = z.object({
  description: z.string().trim().min(3).max(500),
  category: z.string().trim().min(2).max(80),
  quantity: z.coerce.number().int().min(1).max(10000),
  declaredValueMinor: z.coerce.number().int().min(0).max(1_000_000_000_000),
  hsCode: z.string().trim().max(20).optional(),
  originCountry: z.string().regex(/^[A-Z]{2}$/).optional(),
});

const parcel = z.object({
  quantity: z.coerce.number().int().min(1).max(1000),
  weightKg: z.coerce.number().positive().max(1000),
  lengthCm: z.coerce.number().positive().max(300),
  widthCm: z.coerce.number().positive().max(300),
  heightCm: z.coerce.number().positive().max(300),
  items: z.array(item).min(1).max(50),
});

export const bookingSchema = z.object({
  originCityId: z.string().min(1),
  destinationCityId: z.string().min(1),
  serviceTier: z.enum(SERVICE_TIERS),
  handover: z.enum(["pickup", "drop_off"]),
  pickupAddress: address,
  deliveryAddress: address,
  receiverEmail: z.email().optional().or(z.literal("")),
  parcels: z.array(parcel).min(1).max(20),
  organizationId: z.uuid().optional(),
  draftId: z.uuid().optional(),
  termsAccepted: z.literal(true),
  /** International only: the sender read and accepted the duties and taxes disclosure. */
  dutiesAccepted: z.boolean().optional(),
});

export type BookingInput = z.infer<typeof bookingSchema>;
