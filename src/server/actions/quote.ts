"use server";

import { z } from "zod";

import { quoteRequestSchema } from "@/lib/quotes/schema";
import { getNetwork } from "@/server/network/repository";
import { quoteShipment, type QuoteResult } from "@/server/quotes/quote-service";

export type QuoteActionResult =
  QuoteResult | { ok: false; reason: "invalid"; fieldErrors: Record<string, string[] | undefined> };

/**
 * Quick quote for the home page and /ship. Prices are not locked here; Phase 3
 * stores a `quotes` row with a 30-minute lock when the user starts a booking.
 */
export async function getQuickQuote(input: unknown): Promise<QuoteActionResult> {
  const parsed = quoteRequestSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, reason: "invalid", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  return quoteShipment(await getNetwork(), parsed.data);
}
