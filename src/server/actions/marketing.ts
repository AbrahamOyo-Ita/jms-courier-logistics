"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { newsletterSchema, routeInterestSchema, type FormActionResult } from "@/lib/marketing/schemas";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { supabaseEnv } from "@/lib/supabase/env";
import { limitKey, PUBLIC_FORM_LIMITS, overLimit } from "@/server/security/rate-limit";
import { requestMeta } from "@/server/security/request-meta";

/**
 * Public marketing forms. Writes go through the service role because the tables have
 * no public policies. Without a database we say so plainly instead of pretending the
 * signup worked. Rate-limited per connection.
 */

const UNAVAILABLE: FormActionResult = {
  status: "unavailable",
  message: "Sign-ups are not open yet. Please try again soon.",
};

function canWrite(): boolean {
  return Boolean(supabaseEnv() && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/** Untyped until `pnpm db:types` is run against a database with the Phase 1A migration. */
const db = () => getSupabaseAdminClient() as unknown as SupabaseClient;

const listLimit = async () =>
  overLimit([limitKey("signup-list-ip", (await requestMeta()).ip), PUBLIC_FORM_LIMITS.signupListPerIp]);

export async function subscribeToNewsletter(input: unknown): Promise<FormActionResult> {
  const parsed = newsletterSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  if (!canWrite()) return UNAVAILABLE;
  const over = await listLimit();
  if (over) return { status: "error", message: over };
  const { error } = await db()
    .from("newsletter_subscribers")
    .upsert({ email: parsed.data.email, source: "footer" }, { onConflict: "email", ignoreDuplicates: true });
  if (error) {
    console.error(JSON.stringify({ level: "error", msg: "newsletter_insert_failed", code: error.code }));
    return { status: "error", message: "We couldn't save your email. Please try again." };
  }
  return { status: "ok", message: "You're subscribed. Watch your inbox for JMS news and shipping tips." };
}

export async function registerRouteInterest(input: unknown): Promise<FormActionResult> {
  const parsed = routeInterestSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  if (!canWrite()) return UNAVAILABLE;
  const over = await listLimit();
  if (over) return { status: "error", message: over };
  const { email, originCity, destinationCity } = parsed.data;
  const { error } = await db().from("route_interest").upsert(
    { email, origin_city: originCity, destination_city: destinationCity },
    {
      onConflict: "email,origin_city,destination_city",
      ignoreDuplicates: true,
    },
  );
  if (error) {
    console.error(JSON.stringify({ level: "error", msg: "route_interest_insert_failed", code: error.code }));
    return { status: "error", message: "We couldn't save your request. Please try again." };
  }
  return { status: "ok", message: `Thanks. We'll email you when ${originCity} → ${destinationCity} opens.` };
}
