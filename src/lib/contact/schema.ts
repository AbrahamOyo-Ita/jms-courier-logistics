import { z } from "zod";

import { normaliseTrackingId } from "@/lib/tracking/tracking-id";

/**
 * Contact form (/contact). Shared by the client form and the server action. Limits match
 * the `contact_messages` table checks (supabase/migrations/20261213020000_marketing_pages.sql).
 */

export const CONTACT_TOPICS = ["sales", "support", "partnerships", "media", "other"] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export const CONTACT_TOPIC_META: Record<ContactTopic, { label: string; description: string; team: string }> = {
  sales: {
    label: "Sales and quotes",
    description: "Business accounts, volume pricing, new routes",
    team: "Sales",
  },
  support: {
    label: "Support with a shipment",
    description: "Tracking, delivery, billing or a claim",
    team: "Customer Support",
  },
  partnerships: {
    label: "Partnerships",
    description: "Riders, courier and freight companies",
    team: "Partner Management",
  },
  media: {
    label: "Media and press",
    description: "Interviews, press enquiries, brand use",
    team: "Communications",
  },
  other: {
    label: "Something else",
    description: "We'll make sure it reaches the right person",
    team: "Customer Support",
  },
};

/** The team that receives a message (stored as `contact_messages.routed_to`). */
export function routeContactTopic(topic: ContactTopic): string {
  return CONTACT_TOPIC_META[topic].team;
}

const optionalTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const contactSchema = z
  .object({
    topic: z.enum(CONTACT_TOPICS, { message: "Choose what your message is about" }),
    name: z.string().trim().min(1, "Enter your name").max(120, "Keep your name under 120 characters"),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email({ message: "Enter a valid email address" })),
    phone: optionalTrimmed(32).refine((v) => !v || /^\+?[\d\s()-]{7,20}$/.test(v), {
      message: "Enter a valid phone number, for example +234 800 000 0000",
    }),
    trackingId: optionalTrimmed(40),
    message: z
      .string()
      .trim()
      .min(10, "Tell us a little more (at least 10 characters)")
      .max(5000, "Keep your message under 5,000 characters"),
    /** Honeypot: real people never see or fill this field. */
    company: z.string().max(0).optional().default(""),
  })
  .transform((v, ctx) => {
    if (!v.trackingId) return v;
    const id = normaliseTrackingId(v.trackingId);
    if (!id) {
      ctx.addIssue({
        code: "custom",
        path: ["trackingId"],
        message: "That doesn't look like a JMS tracking ID, for example JMS-NG-NG-000431",
      });
      return z.NEVER;
    }
    return { ...v, trackingId: id };
  });

export type ContactInput = z.input<typeof contactSchema>;
export type ContactData = z.output<typeof contactSchema>;
