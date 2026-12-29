import { NextResponse } from "next/server";

import { cronAuthorised } from "@/server/security/cron";
import { runTransportJobs } from "@/server/transport/jobs";

/** Transport housekeeping and notices (vercel.json: every 5 minutes). */
async function run(request: Request) {
  if (!cronAuthorised(request))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await runTransportJobs());
  } catch {
    return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  }
}

/** Longest a run may take; the next one picks up what is left. */
export const maxDuration = 60;
export const GET = run;
export const POST = run;
