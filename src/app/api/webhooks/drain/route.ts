import { NextResponse } from "next/server";

import { cronAuthorised } from "@/server/security/cron";
import { drainWebhookDeliveries } from "@/server/api/webhooks";

/** Cron worker for merchant webhooks (every minute; see vercel.json). */
async function drain(request: Request) {
  if (!cronAuthorised(request))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await drainWebhookDeliveries());
  } catch {
    return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  }
}

/** Longest a run may take; the next one picks up what is left. */
export const maxDuration = 60;
export const GET = drain;
export const POST = drain;
