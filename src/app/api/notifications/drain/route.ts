import { NextResponse } from "next/server";

import { drainJobOfferOutbox, drainNotificationOutbox } from "@/server/notifications/deliver";
import { drainTransportNotices } from "@/server/transport/notify";

async function drain(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`)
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
