import { NextResponse } from "next/server";

import { drainWebhookDeliveries } from "@/server/api/webhooks";

/** Cron worker for merchant webhooks (every minute; see vercel.json). */
async function drain(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await drainWebhookDeliveries());
  } catch {
    return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  }
}

export const GET = drain;
export const POST = drain;
