"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { businessLeadSchema } from "@/lib/business/schema";
import type { FormActionResult } from "@/lib/marketing/schemas";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { supabaseEnv } from "@/lib/supabase/env";
import { limitKey, PUBLIC_FORM_LIMITS, overLimit } from "@/server/security/rate-limit";
import { requestMeta } from "@/server/security/request-meta";

/**
 * Business lead form (/business). Writes to `business_leads` with the service role
 * (the table has no public policies). Without a database we say so plainly instead of
 * pretending the request reached the sales team. Rate-limited per connection.
 */

function canWrite(): boolean {
  return Boolean(supabaseEnv() && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/** Untyped until `pnpm db:types` is run against a database with the Phase 1B migration. */
const db = () => getSupabaseAdminClient() as unknown as SupabaseClient;

export async function submitBusinessLead(input: unknown): Promise<FormActionResult> {
  const parsed = businessLeadSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  if (!canWrite()) {
    return {
      status: "unavailable",
      message:
        "Our online sales form isn't connected yet, so this request was not sent. Please call or email the JMS team instead.",
    };
  }
  const { company, name, email, phone, monthlyVolume, lanes, message } = parsed.data;
  const over = await overLimit([limitKey("lead-ip", (await requestMeta()).ip), PUBLIC_FORM_LIMITS.leadPerIp]);
  if (over) return { status: "error", message: over };
  const { error } = await db()
    .from("business_leads")
    .insert({
      company,
      name,
      email,
      phone: phone ?? null,
      monthly_volume: monthlyVolume,
      lanes: lanes ?? null,
      message: message ?? null,
    });
  if (error) {
    console.error(JSON.stringify({ level: "error", msg: "business_lead_insert_failed", code: error.code }));
    return { status: "error", message: "We couldn't send your request. Please try again, or call us." };
  }
  return {
    status: "ok",
    message: `Thanks, ${name.split(" ")[0]}. The JMS business team will contact you at ${email}.`,
  };
}
