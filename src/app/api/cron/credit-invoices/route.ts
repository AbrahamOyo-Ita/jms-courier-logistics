import { NextResponse } from "next/server";

import { cronAuthorised } from "@/server/security/cron";
import { adminDb } from "@/server/db";

/**
 * Issues post-paid credit invoices for the previous calendar month. Runs on the 1st
 * (vercel.json); safe to run again because each business, currency and month gets at
 * most one invoice.
 */
async function run(request: Request) {
  if (!cronAuthorised(request))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 10);
  const { data, error } = await adminDb().rpc("issue_credit_invoices", { p_period_start: start });
  if (error) return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  return NextResponse.json({ period: start, issued: data });
}

/** Longest a run may take; the next one picks up what is left. */
export const maxDuration = 60;
export const GET = run;
export const POST = run;
