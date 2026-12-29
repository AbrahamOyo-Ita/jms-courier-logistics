import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getSupabaseAdminClient, getSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Database clients for server code. Untyped until `pnpm db:types` is run against a
 * database with the Phase 2 migrations (then switch to the generated Database type).
 *
 * - userDb(): runs as the signed-in user, so RLS applies. Use for everything a user
 *   does to their own data.
 * - adminDb(): service role, bypasses RLS. Only after an explicit authorisation check,
 *   and always with recordAudit() for staff actions (A5 rule 11).
 */
export async function userDb(): Promise<SupabaseClient> {
  return (await getSupabaseServerClient()) as unknown as SupabaseClient;
}

export function adminDb(): SupabaseClient {
  return getSupabaseAdminClient() as unknown as SupabaseClient;
}
