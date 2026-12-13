import { NextResponse } from "next/server";
import { z } from "zod";

import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getPortalSession } from "@/server/auth/session";

export const dynamic = "force-dynamic";

const portalSchema = z.enum(["app", "biz", "rider", "partner", "admin"]);
const endpointSchema = z
  .string()
  .url()
  .max(2048)
  .refine((value) => new URL(value).protocol === "https:");
const statusSchema = z.object({ action: z.literal("status"), endpoint: endpointSchema });
const subscriptionSchema = z.object({
  action: z.literal("register"),
  portal: portalSchema,
  endpoint: endpointSchema,
  keys: z.object({
    p256dh: z.string().min(16).max(256),
    auth: z.string().min(8).max(128),
  }),
  expirationTime: z.number().finite().nullable().optional(),
});
const postSchema = z.discriminatedUnion("action", [statusSchema, subscriptionSchema]);
const deleteSchema = z.object({ endpoint: endpointSchema });

function isSameOrigin(request: Request): boolean {
  const originHeader = request.headers.get("origin");
  if (!originHeader) return false;

  try {
    const requestUrl = new URL(request.url);
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",", 1)[0]?.trim();
    const host = (forwardedHost ?? request.headers.get("host") ?? requestUrl.host).toLowerCase();
    const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",", 1)[0]?.trim();
    const protocol = forwardedProtocol ? `${forwardedProtocol.replace(/:$/, "")}:` : requestUrl.protocol;
    const origin = new URL(originHeader);
    return origin.host.toLowerCase() === host && origin.protocol === protocol;
  } catch {
    return false;
  }
}

async function authenticatedUserId() {
  const session = await getPortalSession();
  return session.kind === "user" ? session.user.id : null;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Push settings can only be changed from JMS." }, { status: 403 });
  }

  const userId = await authenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Sign in before managing push for this device." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "The push subscription was invalid." }, { status: 400 });

  const supabase = await getSupabaseServerClient();
  if (parsed.data.action === "status") {
    const { data, error } = await supabase
      .from("push_subscriptions")
      .select("id")
      .eq("user_id", userId)
      .eq("endpoint", parsed.data.endpoint)
      .maybeSingle();
    if (error) return NextResponse.json({ error: "We couldn't check this device's push settings." }, { status: 500 });
    return NextResponse.json({ active: Boolean(data) }, { headers: { "Cache-Control": "no-store" } });
  }

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: userId,
      portal: parsed.data.portal,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      expiration_time: parsed.data.expirationTime ?? null,
      user_agent: request.headers.get("user-agent")?.slice(0, 512) ?? null,
    },
    { onConflict: "endpoint" },
  );
  if (error) {
    if (error.code === "42501" || error.code === "23505") {
      return NextResponse.json(
        {
          error: "This device's push subscription is linked to another JMS account. Remove it from that account first.",
        },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "We couldn't save this device's push subscription." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Push settings can only be changed from JMS." }, { status: 403 });
  }

  const userId = await authenticatedUserId();
  if (!userId) return NextResponse.json({ error: "Sign in before managing push for this device." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "The push endpoint was invalid." }, { status: 400 });

  const supabase = await getSupabaseServerClient();
  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("user_id", userId)
    .eq("endpoint", parsed.data.endpoint);
  if (error)
    return NextResponse.json({ error: "We couldn't remove this device's push subscription." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
