"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { contactSchema, routeContactTopic } from "@/lib/contact/schema";
import type { FormActionResult } from "@/lib/marketing/schemas";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { supabaseEnv } from "@/lib/supabase/env";
import { limitKey, PUBLIC_FORM_LIMITS, overLimit } from "@/server/security/rate-limit";
import { requestMeta } from "@/server/security/request-meta";

/**
 * Contact form. Writes to `contact_messages` with the service role (the table has no
 * public policies). Without a database we say so plainly and point people to phone and
 * email instead of pretending the message was sent. Rate-limited per connection and per email.
 */

function canWrite(): boolean {
  return Boolean(supabaseEnv() && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/** Untyped until `pnpm db:types` is run against a database with the Phase 1B migration. */
const db = () => getSupabaseAdminClient() as unknown as SupabaseClient;

export async function sendContactMessage(input: unknown): Promise<FormActionResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return { status: "invalid", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  if (!canWrite()) {
    return {
      status: "unavailable",
      message: "Online messages are not open yet. Please call or email us and we'll help straight away.",
    };
  }
  const { topic, name, email, phone, trackingId, message } = parsed.data;
  const over = await overLimit(
    [limitKey("contact-ip", (await requestMeta()).ip), PUBLIC_FORM_LIMITS.contactPerIp],
    [limitKey("contact-email", email), PUBLIC_FORM_LIMITS.contactPerEmail],
  );
  if (over) return { status: "error", message: over };
  const routedTo = routeContactTopic(topic);
  const { error } = await db()
    .from("contact_messages")
    .insert({
      topic,
      name,
      email,
      phone: phone ?? null,
      tracking_id: trackingId ?? null,
      message,
      routed_to: routedTo,
    });
  if (error) {
    console.error(JSON.stringify({ level: "error", msg: "contact_message_insert_failed", code: error.code }));
    return { status: "error", message: "We couldn't send your message. Please try again, or call or email us." };
  }
  return { status: "ok", message: `Thanks, ${name}. Your message is with our ${routedTo} team.` };
}
