import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** The same five minutes as `revalidate` on the public pages. */
const REUSE_SECONDS = 300;

const reuse: typeof fetch = (input, init) => fetch(input, { ...init, next: { revalidate: REUSE_SECONDS } });

/**
 * Reads what everyone may see (content, network, offices), with no cookies and no session.
 *
 * On a finished build each public page is made once and then served ready-made, so it does not
 * ask the database on a visit. `next dev` makes the page again on every click, and each of these
 * reads costs about half a second from Nigeria, so in development the answers are kept for as
 * long as a finished page would be. Saving in the admin clears them (revalidatePath), and so
 * does a hard refresh. Production is unchanged: nothing is kept there besides the page.
 *
 * Not for anything about one person or one shipment.
 */
export function createPublicClient(env: { url: string; anonKey: string }): SupabaseClient {
  return createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(process.env.NODE_ENV === "development" ? { global: { fetch: reuse } } : {}),
  });
}
