import "server-only";

import { cache } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { normaliseTrackingId } from "@/lib/tracking/tracking-id";
import { supabaseEnv } from "@/lib/supabase/env";
import { toPublicTracking, type PublicTracking } from "./projection";

export type { PublicTracking, PublicTrackingEvent } from "./projection";

/**
 * Public tracking lookup for /track/[trackingId].
 *
 * Shipments and tracking_events arrive in Phase 3/4. The lookup calls a SECURITY DEFINER
 * RPC, `get_public_tracking(p_tracking_id text)`, which must return only the public
 * projection (see ./projection.ts for the row shape). Going through an RPC means the
 * anon role never gets direct SELECT on shipments.
 *
 * Returns null (never a made-up shipment) when the ID is invalid, Supabase is not
 * configured, the RPC or tables don't exist yet, or no shipment matches.
 */
export const getPublicTracking = cache(async (input: string): Promise<PublicTracking | null> => {
  const id = normaliseTrackingId(input);
  if (!id) return null;
  const env = supabaseEnv();
  if (!env) return null;

  // Cookie-less anon client: the result is the same for everyone, so no session is read.
  const client = createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  }) as unknown as SupabaseClient;

  try {
    const { data, error } = await client.rpc("get_public_tracking", { p_tracking_id: id });
    if (error) {
      // PGRST202 / 42883: function missing (before Phase 3). 42P01: table missing.
      if (!["PGRST202", "42883", "42P01"].includes(error.code ?? "")) {
        console.error(JSON.stringify({ level: "error", msg: "public_tracking_failed", code: error.code }));
      }
      return null;
    }
    const row = Array.isArray(data) ? data[0] : data;
    return row ? toPublicTracking(row, id) : null;
  } catch (err) {
    console.error(
      JSON.stringify({ level: "error", msg: "public_tracking_failed", error: (err as Error)?.message ?? "unknown" }),
    );
    return null;
  }
});
