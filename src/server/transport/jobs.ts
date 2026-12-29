import "server-only";

import { forwardPath, isTripPhase } from "@/lib/transport/trip-status";
import { adminDb } from "@/server/db";
import { drainTransportNotices, queueTransportNotice } from "./notify";
import { providerFor } from "./status-providers";

/**
 * Scheduled transport work (every 5 minutes from vercel.json, idempotent):
 * release expired seat holds, departure and arrival notices, document expiry
 * (suspends at once by making the subject ineligible, and warns at 30, 14 and 3 days),
 * external status feeds for sea and air, then the notification drain.
 */
export async function runTransportJobs() {
  const db = adminDb();
  const out: Record<string, unknown> = {};
  out.holdsReleased = (await db.rpc("release_expired_seat_holds")).data ?? 0;
  out.timeNotices = (await db.rpc("transport_time_notices")).data ?? 0;
  out.documents = await documentExpiry();
  out.providers = await syncProviders();
  // Client decision §7: statements are prepared on each operator's settlement cycle.
  out.settlements = (await db.rpc("run_due_settlements")).data ?? 0;
  out.notices = await drainTransportNotices(50);
  return out;
}

async function documentExpiry() {
  const db = adminDb();
  const { data, error } = await db.rpc("transport_document_expiry_sweep");
  if (error) return { error: error.code };
  const rows = (data ?? []) as {
    document_id: string;
    subject_type: string;
    subject_id: string;
    kind: string;
    expires_on: string;
    state: string;
  }[];
  for (const r of rows) {
    const recipients = new Set<string>();
    let operatorId: string | null = null;
    if (r.subject_type === "operator") operatorId = r.subject_id;
    if (r.subject_type === "vehicle")
      operatorId =
        ((await db.from("vehicles").select("operator_id").eq("id", r.subject_id).maybeSingle()).data
          ?.operator_id as string) ?? null;
    if (r.subject_type === "driver") {
      const { data: d } = await db
        .from("transport_drivers")
        .select("user_id,operator_id")
        .eq("id", r.subject_id)
        .maybeSingle();
      if (d) {
        recipients.add(d.user_id);
        operatorId = d.operator_id;
      }
    }
    if (operatorId) {
      const { data: members } = await db
        .from("organization_members")
        .select("user_id")
        .eq("organization_id", operatorId)
        .eq("role", "transport_partner_admin");
      for (const m of members ?? []) recipients.add(m.user_id);
    }
    const label = r.kind.replaceAll("_", " ");
    const days = Math.round((new Date(r.expires_on).getTime() - Date.now()) / 86_400_000);
    for (const userId of recipients)
      await queueTransportNotice({
        userId,
        key: `doc:${r.document_id}:${r.state}:${r.state === "expired" ? "0" : String(days)}`,
        kind: "document_expiry",
        title: r.state === "expired" ? "Document expired" : "Document expiring soon",
        body:
          r.state === "expired"
            ? `The ${label} on file expired on ${r.expires_on}. Trips that need it can't be scheduled or sold until a new one is approved.`
            : `The ${label} on file expires on ${r.expires_on}. Upload the renewal now to avoid a suspension.`,
        href: r.subject_type === "driver" && !operatorId ? "/driver/profile" : "/operator/company",
        urgent: r.state === "expired",
      });
  }
  return { swept: rows.length };
}

async function syncProviders() {
  const db = adminDb();
  const { data: trips } = await db
    .from("trips")
    .select("id,mode,status,external_ref,departure_at,operator_id")
    .in("mode", ["sea", "air"])
    .not("external_ref", "is", null)
    .not("status", "in", "(completed,cancelled)")
    .gte("departure_at", new Date(Date.now() - 36 * 3600_000).toISOString())
    .lte("departure_at", new Date(Date.now() + 24 * 3600_000).toISOString())
    .limit(50);
  const operators = [...new Set((trips ?? []).map((t) => t.operator_id as string))];
  const { data: integrations } = operators.length
    ? await db
        .from("transport_integrations")
        .select("operator_id,mode,provider,secret_env,status")
        .eq("purpose", "status")
        .in("operator_id", operators)
    : { data: [] };
  let updated = 0;
  for (const t of trips ?? []) {
    const provider = providerFor(
      t.mode,
      (integrations ?? []).find((i) => i.operator_id === t.operator_id && i.mode === t.mode),
    );
    if (!provider || !isTripPhase(t.status)) continue;
    const status = await provider.fetchStatus({ externalRef: t.external_ref, departureAt: t.departure_at });
    if (!status) continue;
    if (status.delayMinutes && status.phase === t.status) {
      const { data: last } = await db
        .from("trip_events")
        .select("delay_minutes")
        .eq("trip_id", t.id)
        .eq("status", "delayed")
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!last || (last.delay_minutes ?? 0) < status.delayMinutes) {
        await db.rpc("record_trip_event", {
          p_trip: t.id,
          p_status: "delayed",
          p_actor: null,
          p_source: "provider",
          p_note: status.note ?? "Reported by the operator",
          p_delay_minutes: status.delayMinutes - (last?.delay_minutes ?? 0),
        });
        updated++;
      }
      continue;
    }
    for (const phase of forwardPath(t.status, status.phase) ?? []) {
      const { error } = await db.rpc("record_trip_event", {
        p_trip: t.id,
        p_status: phase,
        p_actor: null,
        p_source: "provider",
        p_note: phase === "cancelled" ? (status.note ?? "Cancelled by the operator") : null,
      });
      if (error) break;
      updated++;
    }
  }
  return { updated };
}
