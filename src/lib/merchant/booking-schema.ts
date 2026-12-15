import { z } from "zod";
import { bookingSchema } from "@/lib/booking/schema";

/**
 * A booking made on a business account (bulk upload, API, wallet or credit). Same
 * fields and limits as the single booking form, plus the merchant's own order
 * reference. Payment is chosen separately.
 */
const parcelShape = bookingSchema.shape.parcels.element;

export const accountBookingSchema = bookingSchema
  .omit({ termsAccepted: true, draftId: true, organizationId: true })
  .extend({
    handover: z.enum(["pickup", "drop_off"]).default("pickup"),
    reference: z.string().trim().max(64).optional(),
    // The API declares items per shipment, so later parcels may carry none; the
    // shipment as a whole must still declare at least one item.
    parcels: z
      .array(parcelShape.extend({ items: parcelShape.shape.items.unwrap().array().max(50) }))
      .min(1)
      .max(20)
      .refine((parcels) => parcels.some((p) => p.items.length > 0), {
        message: "Declare at least one item.",
        path: [0, "items"],
      }),
  });

export type AccountBooking = z.infer<typeof accountBookingSchema>;
export type AccountBookingInput = z.input<typeof accountBookingSchema>;

export const PAYMENT_METHODS = ["card", "wallet", "credit"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Why a booking cannot be priced. Codes match the public API error codes. */
export type BookingProblem =
  | { code: "invalid_request"; message: string; fieldErrors?: Record<string, string[]> }
  | { code: "route_not_serviceable"; message: string }
  | { code: "prohibited_item"; message: string }
  | { code: "review_required"; message: string }
  | { code: "rate_unavailable"; message: string };
