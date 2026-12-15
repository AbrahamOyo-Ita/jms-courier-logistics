import "server-only";

import { adminDb } from "@/server/db";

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
  const { data, error } = await db
    .from("notifications")
    .upsert(
      { user_id: input.userId, source_key: input.sourceKey, title: input.title, body: input.body, href: input.href },
      { onConflict: "user_id,source_key", ignoreDuplicates: true },
    )
    .select("id");
  if (error) {
    console.error(JSON.stringify({ level: "error", msg: "notice_insert_failed", code: error.code }));
    return;
  }
  // ignoreDuplicates returns no row when the notice already existed: don't email twice.
  if (!data?.length || input.email === false || !process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return;
  const { data: user } = await db.auth.admin.getUserById(input.userId);
  const to = user.user?.email;
  if (!to) return;
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://www.jmslogistics.com";
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [to],
        subject: `JMS: ${input.title}`,
        text: `${input.body}\n\n${new URL(input.href, site).toString()}`,
      }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    console.error(JSON.stringify({ level: "warn", msg: "notice_email_failed" }));
  }
}
