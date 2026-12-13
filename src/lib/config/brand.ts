/**
 * Company facts. Only facts from the flyers/PRD are filled in; everything else is
 * `[PLACEHOLDER]` and tracked in docs/placeholders.md (A1, A5 rule 12).
 * In Phase 5 contact details move to the CMS; this remains the fallback.
 */

export const PLACEHOLDER = "[PLACEHOLDER]" as const;

export const brand = {
  name: "JMS Courier & Logistics",
  shortName: "JMS",
  tagline: "Your Package. Our Priority.",
  lines: {
    reach: "Wherever it needs to go, we'll get it there.",
    partner: "More than a delivery service. A global logistics partner.",
    global: "Send. Ship. Deliver. Anywhere in the world.",
    pillars: "Fast. Reliable. Secure.",
    anytime: "Anywhere. Anytime.",
    connection: "Global Delivery. Local Connection.",
  },
  pillars: ["On-Time Delivery", "Safe & Secure", "Trusted Partner", "Dedicated Support"] as const,
  coverage: ["Local (Calabar)", "Nationwide (Nigeria)", "International"] as const,
  headOffice: {
    street: "5 Akim Road",
    city: "Calabar",
    region: "Cross River State",
    country: "Nigeria",
    countryCode: "NG",
  },
  website: "https://www.jmslogistics.com",
  contact: {
    phone: process.env.NEXT_PUBLIC_CONTACT_PHONE || PLACEHOLDER,
    whatsapp: process.env.NEXT_PUBLIC_CONTACT_WHATSAPP || PLACEHOLDER,
    email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || PLACEHOLDER,
    hours: PLACEHOLDER,
  },
  colours: {
    theme: "#1B3FA0",
    background: "#FFFFFF",
  },
} as const;

export function isPlaceholder(value: string): boolean {
  return value === PLACEHOLDER || value.startsWith("[PLACEHOLDER");
}

export function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
}
