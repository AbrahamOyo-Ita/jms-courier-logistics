import { z } from "zod";

import { SERVICE_TIERS, type ServiceTier } from "@/lib/network/types";
import { quoteRequestSchema, type QuoteRequest } from "@/lib/quotes/schema";

/**
 * The quote carried in the /ship URL. QuickQuote's "Book this" links to
 * `/ship?from=&to=&tier=&w=&l=&wd=&h=&type=`. Keeping the quote in the URL means it
 * survives login: the sign-in link passes the whole /ship URL as `next` and Phase 2
 * sends the user back to it after authentication.
 */

export type ShipQuote = { request: QuoteRequest; tier: ServiceTier | null };

type ParamsLike = { get(name: string): string | null };

const tierSchema = z.enum(SERVICE_TIERS);

/** Reads a quote from /ship search params. Returns null when anything is missing or invalid. */
export function parseShipParams(params: ParamsLike): ShipQuote | null {
  const parsed = quoteRequestSchema.safeParse({
    originCityId: params.get("from") ?? undefined,
    destinationCityId: params.get("to") ?? undefined,
    weightKg: params.get("w") ?? undefined,
    lengthCm: params.get("l") ?? undefined,
    widthCm: params.get("wd") ?? undefined,
    heightCm: params.get("h") ?? undefined,
    parcelType: params.get("type") ?? "parcel",
  });
  if (!parsed.success) return null;
  const tier = tierSchema.safeParse(params.get("tier"));
  return { request: parsed.data, tier: tier.success ? tier.data : null };
}

/** The canonical /ship URL for a quote (same keys QuickQuote uses). */
export function shipPathForQuote(q: ShipQuote): string {
  const p = new URLSearchParams({
    from: q.request.originCityId,
    to: q.request.destinationCityId,
    ...(q.tier ? { tier: q.tier } : {}),
    w: String(q.request.weightKg),
    l: String(q.request.lengthCm),
    wd: String(q.request.widthCm),
    h: String(q.request.heightCm),
    type: q.request.parcelType,
  });
  return `/ship?${p.toString()}`;
}

/**
 * Sign-in link that brings the user back to their quote. Phase 2 must accept `next`
 * only when it is a same-origin path (starts with a single "/") to avoid open redirects.
 */
export function loginHrefForQuote(q: ShipQuote | null): string {
  const next = q ? shipPathForQuote(q) : "/ship";
  return `/login?${new URLSearchParams({ next }).toString()}`;
}

/** Same as loginHrefForQuote, for the sign-up path. */
export function signupHrefForQuote(q: ShipQuote | null): string {
  const next = q ? shipPathForQuote(q) : "/ship";
  return `/signup?${new URLSearchParams({ next }).toString()}`;
}
