import { NextResponse } from "next/server";
import { z } from "zod";

import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";

const schema = z.object({
  endpoint: z.url().startsWith("https://").max(2048),
  keys: z.object({ p256dh: z.string().min(20).max(256), auth: z.string().min(10).max(256) }),
});

export async function POST(request: Request) {
  const session = await getPortalSession();
  if (session.kind !== "user") return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });
  const db = await userDb();
  const { error } = await db.from("push_subscriptions").upsert(
    {
      user_id: session.user.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth_key: parsed.data.keys.auth,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: "endpoint" },
  );
  return error
    ? NextResponse.json({ error: "Could not save device" }, { status: 503 })
    : NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await getPortalSession();
  if (session.kind !== "user") return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const parsed = z.object({ endpoint: z.url() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });
  const db = await userDb();
  const { error } = await db
    .from("push_subscriptions")
    .delete()
    .eq("user_id", session.user.id)
    .eq("endpoint", parsed.data.endpoint);
  return error
    ? NextResponse.json({ error: "Could not remove device" }, { status: 503 })
    : NextResponse.json({ ok: true });
}
