import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getSupabaseAdminClient } from "@/lib/supabase/server";
import { supabaseEnv } from "@/lib/supabase/env";

/**
 * Fixed-window rate limits (Phase 2 rule 6). Backed by `rate_limit_hit` in Postgres
 * so limits hold across serverless instances; falls back to process memory when no
 * database is configured (development only, and said so in the logs).
 */

export type LimitRule = { max: number; windowSeconds: number };
export type LimitResult = { ok: boolean; hits: number; retryAfterSeconds: number };

export interface LimitStore {
  hit(key: string, windowSeconds: number): Promise<number>;
  peek(key: string, windowSeconds: number): Promise<number>;
}

export function windowStart(nowMs: number, windowSeconds: number): number {
  return Math.floor(nowMs / 1000 / windowSeconds) * windowSeconds;
}

export function secondsLeft(nowMs: number, windowSeconds: number): number {
  return windowStart(nowMs, windowSeconds) + windowSeconds - Math.floor(nowMs / 1000);
}

export class MemoryLimitStore implements LimitStore {
  private buckets = new Map<string, number>();
  constructor(private now: () => number = Date.now) {}
  async hit(key: string, windowSeconds: number) {
    const k = `${key}@${windowStart(this.now(), windowSeconds)}`;
    const n = (this.buckets.get(k) ?? 0) + 1;
    this.buckets.set(k, n);
    if (this.buckets.size > 10_000) this.buckets.clear();
    return n;
  }
  async peek(key: string, windowSeconds: number) {
    return this.buckets.get(`${key}@${windowStart(this.now(), windowSeconds)}`) ?? 0;
  }
}

class PostgresLimitStore implements LimitStore {
  constructor(private db: SupabaseClient) {}
  async hit(key: string, windowSeconds: number) {
    const { data, error } = await this.db.rpc("rate_limit_hit", { p_key: key, p_window_seconds: windowSeconds });
    if (error) throw new Error(`rate_limit_hit failed: ${error.code}`);
    return Number(data);
  }
  async peek(key: string, windowSeconds: number) {
    const { data, error } = await this.db.rpc("rate_limit_peek", { p_key: key, p_window_seconds: windowSeconds });
    if (error) throw new Error(`rate_limit_peek failed: ${error.code}`);
    return Number(data);
  }
}

let store: LimitStore | null = null;
export function limitStore(): LimitStore {
  if (store) return store;
  if (supabaseEnv() && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    store = new PostgresLimitStore(getSupabaseAdminClient() as unknown as SupabaseClient);
  } else {
    console.warn(JSON.stringify({ level: "warn", msg: "rate_limit_memory_store", note: "no database configured" }));
    store = new MemoryLimitStore();
  }
  return store;
}

/** For tests. */
export function setLimitStore(s: LimitStore | null) {
  store = s;
}

/** Counts this attempt and says whether it is within the rule. */
export async function consume(key: string, rule: LimitRule, now = Date.now()): Promise<LimitResult> {
  const hits = await limitStore().hit(key, rule.windowSeconds);
  return { ok: hits <= rule.max, hits, retryAfterSeconds: hits <= rule.max ? 0 : secondsLeft(now, rule.windowSeconds) };
}

/** Checks without counting (used for lockouts). */
export async function check(key: string, rule: LimitRule, now = Date.now()): Promise<LimitResult> {
  const hits = await limitStore().peek(key, rule.windowSeconds);
  return { ok: hits < rule.max, hits, retryAfterSeconds: hits < rule.max ? 0 : secondsLeft(now, rule.windowSeconds) };
}

/** Limits and lockouts in one place (documented in docs/PROGRESS.md). */
export const AUTH_LIMITS = {
  loginPerIp: { max: 30, windowSeconds: 15 * 60 },
  loginPerEmail: { max: 10, windowSeconds: 15 * 60 },
  /** 5 wrong passwords for an email in 15 minutes locks that email for the rest of the window. */
  loginFailures: { max: 5, windowSeconds: 15 * 60 },
  otpSendPerPhone: { max: 3, windowSeconds: 10 * 60 },
  otpSendPerIp: { max: 10, windowSeconds: 60 * 60 },
  otpVerifyPerPhone: { max: 5, windowSeconds: 10 * 60 },
  signupPerIp: { max: 10, windowSeconds: 60 * 60 },
  resetPerEmail: { max: 3, windowSeconds: 60 * 60 },
  mfaVerifyPerUser: { max: 5, windowSeconds: 10 * 60 },
  bankResolvePerUser: { max: 10, windowSeconds: 60 * 60 },
} satisfies Record<string, LimitRule>;

/** Public forms and invitations: generous for people, useless for scripts. */
export const PUBLIC_FORM_LIMITS = {
  contactPerIp: { max: 10, windowSeconds: 60 * 60 },
  contactPerEmail: { max: 5, windowSeconds: 60 * 60 },
  leadPerIp: { max: 5, windowSeconds: 60 * 60 },
  signupListPerIp: { max: 20, windowSeconds: 60 * 60 },
  invitesPerUser: { max: 20, windowSeconds: 60 * 60 },
  draftsPerUser: { max: 600, windowSeconds: 60 * 60 },
  applicationPerUser: { max: 10, windowSeconds: 60 * 60 },
} satisfies Record<string, LimitRule>;

/**
 * Counts one attempt against every rule and returns the message to show when any is
 * exceeded, or null when the request may go ahead. A limiter outage lets the form
 * through: these are abuse brakes, not access control.
 */
export async function overLimit(...rules: [key: string, rule: LimitRule][]): Promise<string | null> {
  try {
    const results = await Promise.all(rules.map(([key, rule]) => consume(key, rule)));
    const over = results.filter((r) => !r.ok);
    return over.length ? tooManyMessage(Math.max(...over.map((r) => r.retryAfterSeconds))) : null;
  } catch (err) {
    console.error(JSON.stringify({ level: "error", msg: "rate_limit_unavailable", error: (err as Error).message }));
    return null;
  }
}

export const limitKey = (kind: string, id: string | null | undefined) => `${kind}:${(id ?? "unknown").toLowerCase()}`;

export function tooManyMessage(retryAfterSeconds: number): string {
  const mins = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return `Too many attempts. Please wait ${mins} minute${mins === 1 ? "" : "s"} and try again.`;
}
