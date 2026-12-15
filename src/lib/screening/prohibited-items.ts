import { z } from "zod";

import seed from "./prohibited-items.json";

/**
 * Prohibited and restricted goods (CLAUDE.md §A5 rule 10). The same list drives the
 * screening that runs on every item description before payment and the public
 * /legal/prohibited-items page, so what customers read is what the checker enforces.
 *
 * Severity maps onto the booking flow (BUILD_PROMPT Phase 3, "block or flag for review"):
 * - `prohibited`: blocked. The booking cannot be paid for.
 * - `restricted`: flagged for review by JMS staff before the shipment is accepted.
 *
 * DRAFT: this is a common-sense courier list written for the launch. Every row carries
 * `placeholder: true` until JMS (and its legal and customs advisers) review it. Route
 * and country overrides arrive with the routes table in Phase 3.
 *
 * The rows live in prohibited-items.json so `scripts/build-prohibited-seed.mjs` can turn
 * them into SQL without a TypeScript toolchain.
 */

export const SEVERITIES = ["prohibited", "restricted"] as const;
export type Severity = (typeof SEVERITIES)[number];

const phrase = z
  .string()
  .trim()
  .min(2)
  .regex(/^[a-z0-9 ]+$/, "Keywords are lower case letters, digits and single spaces");

export const prohibitedItemSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  category: z.string().min(1),
  severity: z.enum(SEVERITIES),
  /** Plain-language examples shown on the public page. */
  items: z.array(z.string().min(1)).min(1),
  /** Phrases matched against item descriptions (singular; simple plurals match automatically). */
  keywords: z.array(phrase).min(1),
  /** Harmless phrases that contain a keyword, e.g. "glue gun" for "gun". */
  exceptions: z.array(phrase),
  note: z.string(),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  placeholder: z.boolean(),
});
export type ProhibitedItem = z.infer<typeof prohibitedItemSchema>;

/** The draft seed list, validated at import so a typo fails the build, not a booking. */
export const PROHIBITED_ITEMS_SEED: ProhibitedItem[] = z.array(prohibitedItemSchema).parse(seed);

export const SEVERITY_META: Record<Severity, { label: string; outcome: string; description: string }> = {
  prohibited: {
    label: "Prohibited",
    outcome: "Cannot be sent",
    description: "We cannot carry these on any route. Bookings that contain them are blocked before payment.",
  },
  restricted: {
    label: "Restricted",
    outcome: "Needs review",
    description:
      "Accepted on some routes or with extra paperwork. JMS staff review the shipment before it is accepted.",
  },
};
