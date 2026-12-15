import { NextResponse } from "next/server";

import { drainJobOfferOutbox, drainNotificationOutbox } from "@/server/notifications/deliver";

async function drain(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const [tracking,jobs]=await Promise.all([drainNotificationOutbox(),drainJobOfferOutbox()]);
    return NextResponse.json({tracking,jobs});
  } catch {
    return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  }
}

export const GET = drain;
export const POST = drain;
