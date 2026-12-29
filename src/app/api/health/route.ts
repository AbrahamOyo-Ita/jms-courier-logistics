import { NextResponse } from "next/server";

import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

/**
 * Uptime check for monitors (Better Stack, UptimeRobot, Vercel checks). Public, so it
 * reports only up/down: which keys are missing is on /admin/launch for super admins.
 * 200 when the app and database answer; 503 otherwise.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  let database: "up" | "down" | "not_configured" = "not_configured";
  if (adminConfigured()) {
    try {
      const { count, error } = await adminDb().from("countries").select("code", { head: true, count: "exact" });
      // A missing table gives no error and no count (migrations not applied).
      database = error || count === null ? "down" : "up";
    } catch {
      database = "down";
    }
  }
  const ok = database === "up";
  return NextResponse.json(
    { status: ok ? "ok" : "degraded", database, release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null, ms: Date.now() - started },
    { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
