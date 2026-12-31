import { z } from "zod";

import { brand, isPlaceholder } from "@/lib/config/brand";
import { priceExamplesSchema } from "@/lib/pricing/examples";

/** Site-wide settings staff keep in the dashboard (table `site_settings`), one object per key. */

const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || /^https:\/\/[^\s]+\.[^\s]+$/.test(v), "Use a full link that starts with https://");

export const SOCIAL_NETWORKS = ["instagram", "facebook", "x", "linkedin"] as const;

export const contactSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^\+[\d\s()-]{8,24}$/, "Write the phone number with its country code, like +234 904 605 8884."),
  whatsapp: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\+[\d\s()-]{8,24}$/.test(v), "Write the WhatsApp number with its country code."),
  email: z.email("Enter a valid email address.").max(160),
  hours: z.string().trim().max(120),
  socials: z.partialRecord(z.enum(SOCIAL_NETWORKS), optionalUrl),
});
export type SiteContact = z.infer<typeof contactSchema>;

export const searchSchema = z.object({
  /** The code from Search Console's "HTML tag" method, not the whole tag. */
  google: z
    .string()
    .trim()
    .max(200)
    .transform((v) => /content="([^"]+)"/.exec(v)?.[1] ?? v)
    .refine((v) => /^[\w-]*$/.test(v), "Paste only the code, or the whole meta tag from Google."),
  bing: z
    .string()
    .trim()
    .max(200)
    .transform((v) => /content="([^"]+)"/.exec(v)?.[1] ?? v)
    .refine((v) => /^[\w-]*$/.test(v), "Paste only the code, or the whole meta tag from Bing."),
});
export type SearchSettings = z.infer<typeof searchSchema>;

const known = (v: string) => (isPlaceholder(v) ? "" : v);

/** What the site was built with, used until staff save their own. */
export const DEFAULT_CONTACT: SiteContact = {
  phone: brand.contact.phone,
  whatsapp: known(brand.contact.whatsapp),
  email: brand.contact.email,
  hours: known(brand.contact.hours),
  socials: {},
};
export const DEFAULT_SEARCH: SearchSettings = { google: "", bing: "" };

export const SETTING_SCHEMAS = {
  price_examples: priceExamplesSchema,
  contact: contactSchema,
  search: searchSchema,
} as const;
export type SettingKey = keyof typeof SETTING_SCHEMAS;
