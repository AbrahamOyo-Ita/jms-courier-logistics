import { z } from "zod";

import { parsePhone } from "@/lib/phone";

/**
 * Business lead form (/business). Shared by the client form and the server action
 * (A4: share Zod schemas). Writes to `business_leads`, whose CHECK constraints these
 * limits mirror (company 1–160, name 1–120, valid email).
 */

/** Self-reported monthly volume bands. These describe the lead, not a JMS price tier. */
export const MONTHLY_VOLUMES = ["under_50", "50_200", "200_1000", "1000_5000", "over_5000", "not_sure"] as const;
export type MonthlyVolume = (typeof MONTHLY_VOLUMES)[number];

export const MONTHLY_VOLUME_LABELS: Record<MonthlyVolume, string> = {
  under_50: "Fewer than 50 shipments a month",
  "50_200": "50 to 200 a month",
  "200_1000": "200 to 1,000 a month",
  "1000_5000": "1,000 to 5,000 a month",
  over_5000: "More than 5,000 a month",
  not_sure: "Not sure yet",
};

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .optional()
    .transform((v) => (v ? v : undefined));

export const businessLeadSchema = z.object({
  company: z.string().trim().min(1, "Enter your company name").max(160, "Company name must be 160 characters or less"),
  name: z.string().trim().min(1, "Enter your name").max(120, "Name must be 120 characters or less"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ message: "Enter a valid email address" })),
  /** Optional. Local Nigerian numbers (080…) are accepted; anything else needs a +country code. */
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v, ctx) => {
      if (!v) return undefined;
      const parsed = parsePhone(v, "NG");
      if (!parsed.valid) {
        ctx.addIssue({ code: "custom", message: "Enter a valid phone number, for example 0803 123 4567 or +233…" });
        return z.NEVER;
      }
      return parsed.e164;
    }),
  monthlyVolume: z.enum(MONTHLY_VOLUMES, { message: "Choose your monthly volume" }),
  lanes: optionalText(300, "Keep this under 300 characters"),
  message: optionalText(2000, "Keep this under 2,000 characters"),
  /** Honeypot: hidden from people and assistive tech; bots fill it. */
  website: z.string().max(0).optional().default(""),
});

export type BusinessLeadInput = z.input<typeof businessLeadSchema>;
export type BusinessLead = z.output<typeof businessLeadSchema>;
