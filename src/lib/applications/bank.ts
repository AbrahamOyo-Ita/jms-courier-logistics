import { z } from "zod";

/** Payout account check (Paystack resolve-account). Shared by the client form and the server action. */
export const bankVerifySchema = z.object({
  bankCode: z
    .string({ message: "Choose your bank" })
    .trim()
    .regex(/^[0-9A-Za-z]{2,10}$/, "Choose your bank"),
  bankName: z.string().trim().min(2, "Choose your bank").max(120),
  accountNumber: z
    .string({ message: "Enter your 10-digit account number" })
    .trim()
    .regex(/^\d{10}$/, "Account numbers have 10 digits"),
});
export type BankVerifyInput = z.infer<typeof bankVerifySchema>;

/** What the applicant sees after a successful check (the server stores the same). */
export type VerifiedPayout = {
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  verifiedAt: string;
  /** The account holder's name loosely matches the applicant's (review aid, not a block). */
  namesMatch: boolean;
};

/** 0123456789 → ••••••6789 for display. */
export function maskAccountNumber(n: string): string {
  return n.length <= 4 ? n : `${"•".repeat(n.length - 4)}${n.slice(-4)}`;
}
