import "server-only";

import { cache } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { PROHIBITED_ITEMS_SEED, prohibitedItemSchema, type ProhibitedItem } from "@/lib/screening/prohibited-items";
import { supabaseEnv } from "@/lib/supabase/env";

/**
 * Prohibited items list (CLAUDE.md §A5 rule 10). Reads `prohibited_items` with the anon
 * key and no cookies (RLS exposes active rows only), so the public page stays static.
 * Falls back to the typed seed when Supabase is not configured, the table is empty or
 * unreachable, or a row does not match the schema: same pattern as
 * src/server/content/repository.ts.
 *
 * Unlike CMS stand-ins, draft rows are NOT hidden in production. Screening must never
 * switch off because the list is still awaiting review; the public page labels the
 * list as a draft instead.
 */

let anon: SupabaseClient | null | undefined;
function anonClient(): SupabaseClient | null {
  if (anon !== undefined) return anon;
  const env = supabaseEnv();
  anon = env ? createClient(env.url, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return anon;
}

function camel(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()), v]),
  );
}

function sorted(rows: ProhibitedItem[]): ProhibitedItem[] {
  return rows.filter((r) => r.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
}

export const getProhibitedItems = cache(async (): Promise<ProhibitedItem[]> => {
  const fallback = sorted(PROHIBITED_ITEMS_SEED);
  const client = anonClient();
  if (!client) return fallback;
  try {
    const { data, error } = await client.from("prohibited_items").select("*").order("sort_order");
    if (error || !data || data.length === 0) return fallback;
    const parsed = z.array(prohibitedItemSchema).safeParse(data.map(camel));
    if (!parsed.success) {
      console.error(
        JSON.stringify({
          level: "error",
          msg: "prohibited_items_shape_mismatch",
          issues: parsed.error.issues.slice(0, 3),
        }),
      );
      return fallback;
    }
    return sorted(parsed.data);
  } catch (err) {
    console.error(JSON.stringify({ level: "error", msg: "prohibited_items_unreachable", err: String(err) }));
    return fallback;
  }
});
