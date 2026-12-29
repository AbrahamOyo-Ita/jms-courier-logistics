import "server-only";

import { noticeEmail } from "@/lib/email/templates";
import { adminDb } from "@/server/db";
import { emailConfigured, emailSite, sendEmail } from "@/server/email/send";

/**
 * In-app notice (plus email when Resend is configured) for events that are not tracking
 * milestones: Buy & Ship steps, claim decisions, support replies, identity checks.
 * `sourceKey` makes it idempotent: the same key never notifies the same user twice.
 */
export async function noticeUser(input: {
  userId: string;
  sourceKey: string;
  title: string;
  body: string;
  href: string;
  email?: boolean;
}): Promise<void> {
  const db = adminDb();
  const href = await portalHref(input.userId, input.href);
  const { data, error } = await db
    .from("notifications")
    .upsert(
      { user_id: input.userId, source_key: input.sourceKey, title: input.title, body: input.body, href },
      { onConflict: "user_id,source_key", ignoreDuplicates: true },
    )
    .select("id");
  if (error) {
    console.error(JSON.stringify({ level: "error", msg: "notice_insert_failed", code: error.code }));
    return;
  }
  // ignoreDuplicates returns no row when the notice already existed: don't email twice.
  if (!data?.length || input.email === false || !emailConfigured()) return;
  const { data: user } = await db.auth.admin.getUserById(input.userId);
  const to = user.user?.email;
  if (!to) return;
  const message = noticeEmail({
    title: input.title,
    body: input.body,
    href,
    url: new URL(href, emailSite()).toString(),
  });
  await sendEmail(to, message, `notice/${data[0]!.id}`);
}

/** Business accounts have no customer portal: claims and support live under /biz for them. */
async function portalHref(userId: string, href: string): Promise<string> {
  if (!/^\/app\/(claims|support)(\/|$)/.test(href)) return href;
  const { data } = await adminDb().from("user_roles").select("role").eq("user_id", userId);
  const roles = (data ?? []).map((r) => r.role as string);
  const business = roles.includes("merchant_owner") || roles.includes("merchant_staff");
  return business && !roles.includes("customer") ? href.replace(/^\/app/, "/biz") : href;
}
