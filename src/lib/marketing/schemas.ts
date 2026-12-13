import { z } from "zod";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: "Enter a valid email address" }));

export const newsletterSchema = z.object({
  email,
  /** Honeypot: real people never see or fill this field. */
  company: z.string().max(0).optional().default(""),
});
export type NewsletterInput = z.input<typeof newsletterSchema>;

export const routeInterestSchema = z.object({
  email,
  originCity: z.string().trim().min(1, "Enter the pickup city").max(120),
  destinationCity: z.string().trim().min(1, "Enter the destination city").max(120),
  company: z.string().max(0).optional().default(""),
});
export type RouteInterestInput = z.input<typeof routeInterestSchema>;

export type FormActionResult =
  | { status: "ok"; message: string }
  | { status: "invalid"; fieldErrors: Record<string, string[] | undefined> }
  | { status: "unavailable"; message: string }
  | { status: "error"; message: string };
