import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { supabaseEnv } from "@/lib/supabase/env";
import { createPublicClient } from "@/lib/supabase/public";

const once = (make: (env: { url: string; anonKey: string }) => SupabaseClient) => {
  let db: SupabaseClient | null | undefined;
  return () => {
    if (db !== undefined) return db;
    const env = supabaseEnv();
    db = env ? make(env) : null;
    return db;
  };
};

/** Lists, routes and offices: anon key, no cookies, so public pages stay static. */
export const contentDb = once(createPublicClient);

/**
 * Page wording and site settings. These are kept by tag (unstable_cache) and dropped the moment
 * staff save, so this client must not keep answers of its own underneath, not even in development.
 */
export const publicDb = once((env) =>
  createClient(env.url, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false } }),
);
