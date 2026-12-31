"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";

import { textPage } from "@/lib/cms/page-catalog";
import { HELP_NAMES, SHARED_PAGE, settingTag, textTag } from "@/lib/cms/page-keys";
import { helpNames } from "@/lib/help/names";
import { findItem, problemWith, sameEdges } from "@/lib/cms/page-text-rules";
import { SETTING_SCHEMAS, type SettingKey } from "@/lib/cms/settings";
import type { Role } from "@/lib/auth/roles";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { adminDb } from "@/server/db";
import { recordAudit } from "@/server/security/audit";

/** Content editor writes: page wording and site-wide settings. Checked, audited, live on the next visit. */

type Result = { ok: true; message: string } | { ok: false; message: string };
const fail = (message: string): Result => ({ ok: false, message });
const NOT_READY = "Could not save. Has the website content database update been applied?";

const changesSchema = z.object({
  page: z.string().min(1).max(120),
  changes: z
    .array(z.object({ original: z.string().min(1).max(6000), value: z.string().max(6000) }))
    .min(1)
    .max(400),
});

export async function savePageTexts(input: unknown): Promise<Result> {
  const parsed = changesSchema.safeParse(input);
  if (!parsed.success) return fail("There is nothing to save.");
  const page = textPage(parsed.data.page);
  if (!page) return fail("This page is not in the list any more. Refresh and try again.");
  const access = await requireStaffActor(["super_admin", "country_admin"]);
  if (!access.ok) return fail("Content editor access required.");

  const save: { page: string; original: string; value: string }[] = [];
  const restore: string[] = [];
  for (const { original, value } of parsed.data.changes) {
    const item = findItem(page, original);
    if (!item) return fail("Some of this wording has changed on the site since you opened it. Refresh and try again.");
    // Saving the built-in words is putting the original back.
    if (value.trim() === item.text.trim()) restore.push(original);
    else {
      const problem = problemWith(item, value);
      if (problem) return fail(problem);
      save.push({ page: page.key, original, value: sameEdges(item.text, value) });
    }
  }

  const db = adminDb();
  const touched = [...save.map((s) => s.original), ...restore];
  const { data: rows, error: readError } = await db.from("page_texts").select("original,value").eq("page", page.key);
  if (readError) return fail(NOT_READY);
  const before = (rows ?? []).filter((r) => touched.includes(r.original));
  if (save.length) {
    const now = new Date().toISOString();
    const { error } = await db.from("page_texts").upsert(
      save.map((s) => ({ ...s, updated_by: access.actor.id, updated_at: now })),
      { onConflict: "page,original_hash" },
    );
    if (error) return fail(NOT_READY);
  }
  for (const original of restore.filter((o) => before.some((b) => b.original === o))) {
    const { error } = await db.from("page_texts").delete().eq("page", page.key).eq("original", original);
    if (error) return fail("Some wording could not be put back. Refresh to see what was saved.");
  }
  await recordAudit({
    actorId: access.actor.id,
    actorRoles: access.actor.roles,
    action: "page_text_updated",
    entityType: "page_text",
    entityId: page.key,
    before,
    after: { changed: save.map(({ original, value }) => ({ original, value })), restored: restore },
  });
  revalidateTag(textTag(page.key));
  // Other pages name a help topic or article by its title and summary.
  const named = helpNames()
    .get(page.key)
    ?.some((n) => touched.includes(n));
  if (named) revalidateTag(textTag(HELP_NAMES));
  // Wording used by many pages reaches all of them; a page's own wording only itself.
  if (named || page.key === SHARED_PAGE || !page.path || page.note?.startsWith("Used by every"))
    revalidatePath("/", "layout");
  else revalidatePath(page.path);
  revalidatePath("/admin/cms", "layout");
  const n = save.length + restore.length;
  return {
    ok: true,
    message: `Published ${n} ${n === 1 ? "change" : "changes"}. The site shows ${n === 1 ? "it" : "them"} now.`,
  };
}

const SETTING_EDITORS: Record<SettingKey, readonly Role[]> = {
  contact: ["super_admin", "country_admin"],
  search: ["super_admin", "country_admin"],
  price_examples: ["super_admin", "country_admin", "operations_manager"],
};

export async function saveSiteSetting(key: SettingKey, value: unknown): Promise<Result> {
  if (!Object.hasOwn(SETTING_SCHEMAS, key)) return fail("Unknown setting.");
  const parsed = SETTING_SCHEMAS[key].safeParse(value);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the details.");
  const access = await requireStaffActor(SETTING_EDITORS[key]);
  if (!access.ok) return fail("You don't have access to change this.");
  const db = adminDb();
  const { data: before, error: readError } = await db
    .from("site_settings")
    .select("value")
    .eq("key", key)
    .maybeSingle();
  if (readError) return fail(NOT_READY);
  const { error } = await db
    .from("site_settings")
    .upsert({ key, value: parsed.data, updated_by: access.actor.id, updated_at: new Date().toISOString() });
  if (error) return fail(NOT_READY);
  await recordAudit({
    actorId: access.actor.id,
    actorRoles: access.actor.roles,
    action: "site_setting_updated",
    entityType: "site_setting",
    entityId: key,
    before: before?.value ?? null,
    after: parsed.data,
  });
  revalidateTag(settingTag(key));
  revalidatePath("/", "layout");
  return { ok: true, message: "Published. The site shows it now." };
}

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function uploadPagePhoto(form: FormData): Promise<Result & { url?: string }> {
  const access = await requireStaffActor(["super_admin", "country_admin"]);
  if (!access.ok) return fail("Content editor access required.");
  const file = form.get("file");
  if (!(file instanceof File) || !IMAGE_TYPES[file.type] || file.size === 0 || file.size > 5_000_000)
    return fail("Choose a JPEG, PNG or WebP photo under 5 MB.");
  const path = `pages/${crypto.randomUUID()}.${IMAGE_TYPES[file.type]}`;
  const storage = adminDb().storage.from("cms-media");
  const { error } = await storage.upload(path, file, {
    contentType: file.type,
    upsert: false,
    cacheControl: "31536000",
  });
  if (error) return fail("The photo could not be uploaded. Try again.");
  const url = storage.getPublicUrl(path).data.publicUrl;
  await recordAudit({
    actorId: access.actor.id,
    actorRoles: access.actor.roles,
    action: "cms_image_uploaded",
    entityType: "storage_object",
    entityId: path,
    after: { url },
  });
  return { ok: true, message: "Photo uploaded. Publish to show it on the site.", url };
}
