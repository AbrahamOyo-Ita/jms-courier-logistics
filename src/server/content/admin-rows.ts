import "server-only";

import { snake, type CmsCollection } from "@/lib/cms/collections";
import { CMS_SEEDS } from "@/lib/cms/seeds";
import { adminDb } from "@/server/db";

/** Every row of an editable list, hidden ones included, in the order staff see it. */
export async function collectionRows(c: CmsCollection): Promise<Record<string, unknown>[]> {
  const base = adminDb().from(c.table).select("*");
  const newest = c.table === "blog_posts" ? "published_at" : c.table === "job_openings" ? "posted_at" : c.idField;
  const { data, error } = await (
    c.orderField ? base.order("sort_order").order(c.idField) : base.order(newest, { ascending: false })
  ).limit(500);
  if (error) throw new Error(`Unable to load ${c.label.toLowerCase()}.`);
  return data ?? [];
}

/** What a list launched with, so a preview without a database shows the screen as it is in use. */
export const launchRows = (c: CmsCollection): Record<string, unknown>[] =>
  (CMS_SEEDS[c.table] ?? []).map((seed) =>
    Object.fromEntries(Object.entries(seed as Record<string, unknown>).map(([k, v]) => [snake(k), v])),
  );
