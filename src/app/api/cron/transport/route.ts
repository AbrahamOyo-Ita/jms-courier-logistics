import { NextResponse } from "next/server";

import { runTransportJobs } from "@/server/transport/jobs";

/** Transport housekeeping and notices (vercel.json: every 5 minutes). */
async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await runTransportJobs());
  } catch {
    return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  }
}

export const GET = run;
export const POST = run;
