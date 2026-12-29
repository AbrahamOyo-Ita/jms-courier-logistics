"use server";

import { revalidatePath } from "next/cache";
import { cmsCollection, isPlaceholderRow, slugify, snake, type CmsCollection } from "@/lib/cms/collections";
import { schemaFor } from "@/lib/cms/validation";
import type { Role } from "@/lib/auth/roles";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { adminDb } from "@/server/db";
import { recordAudit } from "@/server/security/audit";
import { CMS_SEEDS as SEEDS } from "@/lib/cms/seeds";

/**
 * Marketing CMS writes (Phase 5). Content staff only; every change is audited and the
 * public pages are revalidated so edits show on the next visit.
 */

const CONTENT_EDITORS = ["super_admin", "country_admin"] as const;
const SETTINGS_EDITORS = ["super_admin"] as const;
type Result = { ok: true; message: string; id?: string } | { ok: false; message: string };
const fail = (message: string): Result => ({ ok: false, message });


type Guard = { error: Result } | { error?: undefined; c: CmsCollection; actor: { id: string; roles: Role[] } };

async function guard(collectionKey: unknown): Promise<Guard> {
  const c = typeof collectionKey === "string" ? cmsCollection(collectionKey) : null;
  if (!c) return { error: fail("Unknown content type.") };
  const access = await requireStaffActor(c.group === "settings" ? SETTINGS_EDITORS : CONTENT_EDITORS);
  if (!access.ok) return { error: fail(c.group === "settings" ? "Super admin access required." : "Content editor access required.") };
  return { c, actor: access.actor };
}

/** Tables without an updated_at column (insurance_options) are written as-is. */
const stamp = (c: CmsCollection, values: Record<string, unknown>) =>
  c.table === "insurance_options" ? values : { ...values, updated_at: new Date().toISOString() };

function publish(c: CmsCollection) {
  // Marketing pages are statically rendered; drop every cached page so the change shows everywhere it appears.
  revalidatePath("/", "layout");
  revalidatePath(c.group === "settings" ? `/admin/settings/${c.key}` : `/admin/cms/${c.key}`);
}

export async function saveCmsRow(input: { collection: string; id: string | null; values: Record<string, unknown> }): Promise<Result> {
  const g = await guard(input?.collection);
  if (g.error) return g.error;
  const { c, actor } = g;
  const parsed = schemaFor(c).safeParse(input.values ?? {});
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the highlighted fields.");
  const values = { ...(parsed.data as Record<string, unknown>) };
  values.placeholder = isPlaceholderRow(c, values);
  const db = adminDb();

  if (input.id) {
    if (typeof input.id !== "string" || input.id.length > 120) return fail("Invalid item.");
    const { data: before } = await db.from(c.table).select("*").eq(c.idField, input.id).maybeSingle();
    if (!before) return fail("This item no longer exists.");
    const { error } = await db.from(c.table).update(stamp(c, values)).eq(c.idField, input.id);
    if (error) return fail(error.code === "23505" ? "Another item already uses that web address." : "Could not save the changes.");
    await recordAudit({ actorId: actor.id, actorRoles: actor.roles, action: "cms_updated", entityType: c.table, entityId: input.id, before, after: values });
    publish(c);
    return { ok: true, message: values.placeholder ? "Saved. It still contains placeholder text, so it stays labelled as a placeholder." : "Saved and published. The placeholder tag is gone.", id: input.id };
  }

  if (!c.canCreate) return fail(`New ${c.label.toLowerCase()} are added in the codebase.`);
  const base = slugify(String(values[c.titleField] ?? c.singular));
  const { data: taken } = await db.from(c.table).select(c.idField).like(c.idField, `${base}%`);
  const used = new Set((taken ?? []).map((r) => (r as unknown as Record<string, string>)[c.idField]));
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  const row: Record<string, unknown> = { ...values, [c.idField]: id };
  if (c.orderField) {
    const { data: last } = await db.from(c.table).select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
    row.sort_order = Number((last as { sort_order?: number } | null)?.sort_order ?? 0) + 1;
  }
  // New items start hidden so they can be checked before they go live.
  if (c.liveField) row[c.liveField] = false;
  const { error } = await db.from(c.table).insert(row);
  if (error) return fail(error.code === "23505" ? "Another item already uses that web address." : "Could not create the item.");
  await recordAudit({ actorId: actor.id, actorRoles: actor.roles, action: "cms_created", entityType: c.table, entityId: id, after: row });
  publish(c);
  return { ok: true, message: `Created. It stays hidden until you switch it on.`, id };
}

export async function setCmsLive(input: { collection: string; id: string; live: boolean }): Promise<Result> {
  const g = await guard(input?.collection);
  if (g.error) return g.error;
  const { c, actor } = g;
  if (!c.liveField || typeof input.id !== "string" || typeof input.live !== "boolean") return fail("Invalid change.");
  const db = adminDb();
  const { data: before } = await db.from(c.table).select("*").eq(c.idField, input.id).maybeSingle();
  if (!before) return fail("This item no longer exists.");
  const { error } = await db.from(c.table).update(stamp(c, { [c.liveField]: input.live })).eq(c.idField, input.id);
  if (error) return fail("Could not update it.");
  await recordAudit({ actorId: actor.id, actorRoles: actor.roles, action: input.live ? "cms_published" : "cms_unpublished",
    entityType: c.table, entityId: input.id, before: { [c.liveField]: (before as Record<string, unknown>)[c.liveField] }, after: { [c.liveField]: input.live } });
  publish(c);
  return { ok: true, message: input.live ? `${c.liveLabel ?? "Live"}.` : "Hidden from the site." };
}

export async function moveCmsRow(input: { collection: string; id: string; direction: "up" | "down" }): Promise<Result> {
  const g = await guard(input?.collection);
  if (g.error) return g.error;
  const { c, actor } = g;
  if (!c.orderField || !["up", "down"].includes(input.direction)) return fail("This list has a fixed order.");
  const db = adminDb();
  const { data: rows } = await db.from(c.table).select(`${c.idField},sort_order`).order("sort_order").order(c.idField);
  const list = ((rows ?? []) as unknown as Record<string, string | number>[]).map((r) => String(r[c.idField]));
  const at = list.indexOf(input.id);
  const to = input.direction === "up" ? at - 1 : at + 1;
  if (at < 0 || to < 0 || to >= list.length) return { ok: true, message: "Already at the end." };
  [list[at], list[to]] = [list[to]!, list[at]!];
  // Renumber 1..n so the order stays unambiguous.
  const results = await Promise.all(list.map((id, i) => db.from(c.table).update({ sort_order: i + 1 }).eq(c.idField, id)));
  if (results.some((r) => r.error)) return fail("Could not reorder.");
  await recordAudit({ actorId: actor.id, actorRoles: actor.roles, action: "cms_reordered", entityType: c.table, entityId: input.id, after: { order: list } });
  publish(c);
  return { ok: true, message: "Order updated." };
}

export async function deleteCmsRow(input: { collection: string; id: string }): Promise<Result> {
  const g = await guard(input?.collection);
  if (g.error) return g.error;
  const { c, actor } = g;
  if (!c.canCreate || typeof input.id !== "string") return fail("This item cannot be deleted here. Unpublish it instead.");
  const db = adminDb();
  const { data: before } = await db.from(c.table).select("*").eq(c.idField, input.id).maybeSingle();
  if (!before) return fail("This item no longer exists.");
  const { error } = await db.from(c.table).delete().eq(c.idField, input.id);
  if (error) return fail(error.code === "23503" ? "It is still in use (for example by a manifest). Close it instead." : "Could not delete it.");
  await recordAudit({ actorId: actor.id, actorRoles: actor.roles, action: "cms_deleted", entityType: c.table, entityId: input.id, before });
  publish(c);
  return { ok: true, message: "Deleted." };
}

/**
 * Until a table has rows the site shows the built-in launch content. Adding one row would
 * replace all of it, so the editor first copies the launch content into the table.
 */
export async function importCmsSeed(input: { collection: string }): Promise<Result> {
  const g = await guard(input?.collection);
  if (g.error) return g.error;
  const { c, actor } = g;
  const db = adminDb();
  const { count } = await db.from(c.table).select("*", { count: "exact", head: true });
  if ((count ?? 0) > 0) return fail("This list already has content.");
  const allowed = new Set([c.idField, ...c.fields.map((f) => f.name), "sort_order", "is_active", "is_approved", "is_published", "placeholder", "featured", "auto_source"]);
  const rows = (SEEDS[c.table] ?? []).map((seed) => Object.fromEntries(
    Object.entries(seed as Record<string, unknown>).map(([k, v]) => [snake(k), v]).filter(([k]) => allowed.has(k as string)),
  ));
  if (!rows.length) return fail("There is no launch content for this list.");
  const { error } = await db.from(c.table).insert(rows);
  if (error) return fail("Could not import the launch content.");
  await recordAudit({ actorId: actor.id, actorRoles: actor.roles, action: "cms_seed_imported", entityType: c.table, entityId: c.table, after: { rows: rows.length } });
  publish(c);
  return { ok: true, message: `Imported ${rows.length} items. Edit them here from now on.` };
}

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function uploadCmsImage(formData: FormData): Promise<Result & { url?: string }> {
  const g = await guard(formData.get("collection"));
  if (g.error) return g.error;
  const { c, actor } = g;
  const file = formData.get("file");
  if (!(file instanceof File) || !IMAGE_TYPES[file.type] || file.size === 0 || file.size > 5_000_000)
    return fail("Choose a JPEG, PNG or WebP image under 5 MB.");
  const path = `${c.key}/${crypto.randomUUID()}.${IMAGE_TYPES[file.type]}`;
  const db = adminDb();
  const { error } = await db.storage.from("cms-media").upload(path, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
  if (error) return fail("Upload failed.");
  const url = db.storage.from("cms-media").getPublicUrl(path).data.publicUrl;
  await recordAudit({ actorId: actor.id, actorRoles: actor.roles, action: "cms_image_uploaded", entityType: "storage_object", entityId: path, after: { url } });
  return { ok: true, message: "Uploaded.", url };
}
