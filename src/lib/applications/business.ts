import { z } from "zod";

import { BUSINESS_TYPES } from "@/lib/auth/schemas";
import type { KycKind } from "./kyc";
import type { MissingTarget } from "./missing";

/** Business verification (KYB, BUILD_PROMPT Phase 2 rule 2). */

export const KYB_DOCUMENTS = [
  "cac_certificate",
  "director_id",
  "proof_of_address",
] as const satisfies readonly KycKind[];

/** The organizations columns an owner may edit while the business is a draft or needs changes. */
export const businessDetailsSchema = z.object({
  organizationId: z.uuid({ message: "Business not found" }),
  name: z.string().trim().min(2, "Enter the business name").max(160, "Name must be 160 characters or less"),
  businessType: z.enum(BUSINESS_TYPES, { message: "Choose a business type" }),
  registrationNumber: z
    .string()
    .trim()
    .min(2, "Enter the registration number (for example, RC 1234567 or BN 1234567)")
    .max(60, "Registration number must be 60 characters or less"),
  address: z.string().trim().min(8, "Enter the business address").max(300, "Address must be 300 characters or less"),
});
export type BusinessDetails = z.infer<typeof businessDetailsSchema>;
export type BusinessDetailsInput = z.input<typeof businessDetailsSchema>;

export const BIZ_MISSING: Record<string, MissingTarget> = {
  cac_certificate: { step: "cac_certificate", label: "Upload your CAC certificate or equivalent" },
  director_id: { step: "director_id", label: "Upload a director's ID" },
  proof_of_address: { step: "proof_of_address", label: "Upload proof of the business address" },
};

/** Which KYB documents are still missing (from the documents already uploaded). */
export function missingKyb(kinds: readonly string[]): (typeof KYB_DOCUMENTS)[number][] {
  return KYB_DOCUMENTS.filter((k) => !kinds.includes(k));
}
