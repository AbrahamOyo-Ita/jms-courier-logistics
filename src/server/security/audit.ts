import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Role } from "@/lib/auth/roles";
import { supabaseEnv } from "@/lib/supabase/env";
import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { requestMeta } from "./request-meta";

/**
 * Audit trails (A5 rule 11, Phase 2 rule 6). Both tables are append-only in the
 * database. Without a database the event is written to the structured server log so
 * nothing is silently dropped.
 */

export type AuthEvent =
  | "sign_in"
  | "sign_in_failed"
  | "locked_out"
  | "sign_out"
  | "sign_out_others"
  | "otp_sent"
  | "otp_verified"
  | "otp_failed"
  | "password_reset_requested"
  | "password_changed"
  | "mfa_enrolled"
  | "mfa_verified"
  | "mfa_failed"
  | "mfa_removed"
  | "signed_up";

function admin(): SupabaseClient | null {
  return supabaseEnv() && process.env.SUPABASE_SERVICE_ROLE_KEY
    ? (getSupabaseAdminClient() as unknown as SupabaseClient)
    : null;
}

export async function recordAuthEvent(e: {
  event: AuthEvent;
  userId?: string | null;
  email?: string | null;
  meta?: Record<string, unknown>;
}): Promise<void> {
  const { ip, userAgent } = await requestMeta();
  const row = {
    user_id: e.userId ?? null,
    email: e.email ?? null,
    event: e.event,
    ip,
    user_agent: userAgent,
    meta: e.meta ?? {},
  };
  const db = admin();
  if (!db) {
    console.info(JSON.stringify({ level: "info", msg: "auth_event", ...row, email: row.email ? "[redacted]" : null }));
    return;
  }
  const { error } = await db.from("auth_events").insert(row);
  if (error)
    console.error(
      JSON.stringify({ level: "error", msg: "auth_event_insert_failed", code: error.code, event: e.event }),
    );
}

export async function recordAudit(e: {
  actorId: string;
  actorRoles: Role[];
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
}): Promise<void> {
  const { ip, userAgent } = await requestMeta();
  const row = {
    actor_id: e.actorId,
    actor_roles: e.actorRoles,
    action: e.action,
    entity_type: e.entityType,
    entity_id: e.entityId ?? null,
    before: e.before ?? null,
    after: e.after ?? null,
    ip,
    user_agent: userAgent,
  };
  const db = admin();
  if (!db) {
    console.info(JSON.stringify({ level: "info", msg: "audit", ...row }));
    return;
  }
  const { error } = await db.from("audit_log").insert(row);
  // An admin action without its audit row must not look successful.
  if (error) throw new Error(`audit_log insert failed: ${error.code}`);
}
