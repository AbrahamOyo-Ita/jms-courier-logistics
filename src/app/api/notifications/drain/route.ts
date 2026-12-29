import { NextResponse } from "next/server";

import { cronAuthorised } from "@/server/security/cron";
import { drainJobOfferOutbox, drainNotificationOutbox } from "@/server/notifications/deliver";
import { drainTransportNotices } from "@/server/transport/notify";

/** Longest a run may take; the next one picks up what is left. */
export const maxDuration = 60;

async function drain(request: Request) {
  if (!cronAuthorised(request))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const [tracking, jobs, trips] = await Promise.all([
      drainNotificationOutbox(),
      drainJobOfferOutbox(),
      drainTransportNotices(),
    ]);
    return NextResponse.json({ tracking, jobs, trips });
  } catch {
    return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  }
}

export const GET = drain;
export const POST = drain;
