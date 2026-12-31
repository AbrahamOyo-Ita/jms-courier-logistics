import "server-only";

import type { SettingKey } from "@/lib/cms/settings";
import { SETTING_SCHEMAS } from "@/lib/cms/settings";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

export type SavedText = { page: string; original: string; value: string; updated_at: string };

/** Every changed wording, read fresh for the editor. Null when there is no database to save to. */
export async function savedTexts(page?: string): Promise<SavedText[] | null> {
  if (!adminConfigured()) return null;
  let q = adminDb().from("page_texts").select("page,original,value,updated_at");
  if (page) q = q.eq("page", page);
  const { data, error } = await q.limit(5000);
  return error ? null : (data as SavedText[]);
}

/** A saved setting, `undefined` when nobody has saved it, null when there is no database to save to. */
export async function savedSetting<K extends SettingKey>(key: K) {
  if (!adminConfigured()) return null;
  const { data, error } = await adminDb().from("site_settings").select("value").eq("key", key).maybeSingle();
  if (error) return null;
  const parsed = SETTING_SCHEMAS[key].safeParse(data?.value);
  return parsed.success ? (parsed.data as ReturnType<(typeof SETTING_SCHEMAS)[K]["parse"]>) : undefined;
}
