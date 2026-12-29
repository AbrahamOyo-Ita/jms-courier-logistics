import { z } from "zod";

import { totpCodeSchema } from "@/lib/auth/schemas";

/** Verifying an existing factor at sign-in: the server picks the factor itself. */
export const loginTotpSchema = totpCodeSchema.omit({ factorId: true });
export type LoginTotpInput = z.input<typeof loginTotpSchema>;

/** Starting TOTP enrolment. The friendly name helps tell several authenticator apps apart. */
export const enrolTotpSchema = z.object({
  friendlyName: z
    .string()
    .trim()
    .max(40, "Use 40 characters or less")
    .optional()
    .transform((v) => v || "Authenticator app"),
});

export const factorIdSchema = z.object({ factorId: z.string().trim().min(1).max(64) });
