"use client";

import { openDB, type IDBPDatabase } from "idb";

/**
 * Offline boarding for drivers (A2: IndexedDB outbox, no Background Sync on iOS).
 * The trip manifest is cached when the driver opens a trip, so a scanned ticket can be
 * checked against it with no signal; the boarding is queued and sent to the server
 * when the connection returns (on `online` and on app resume). The server stays the
 * judge: a queued boarding of a ticket cancelled meanwhile is reported back.
 */
export type ManifestEntry = { reference: string; seat: string; name: string; status: string };
export type QueuedBoarding = { id: string; tripId: string; reference: string; at: number };

let dbp: Promise<IDBPDatabase> | null = null;
function db() {
  return (dbp ??= openDB("jms-driver", 1, {
    upgrade(d) {
      d.createObjectStore("manifests", { keyPath: "tripId" });
      d.createObjectStore("boardings", { keyPath: "id" });
    },
  }));
}

export async function saveManifest(tripId: string, entries: ManifestEntry[]) {
  await (await db()).put("manifests", { tripId, entries, savedAt: Date.now() });
}

export async function getManifest(tripId: string): Promise<ManifestEntry[] | null> {
  const row = await (await db()).get("manifests", tripId);
  return row ? (row.entries as ManifestEntry[]) : null;
}

/** Offline check: is this reference on the cached manifest, and not already boarded? */
export function checkOffline(manifest: ManifestEntry[], reference: string): { result: string; entry?: ManifestEntry } {
  const ref = reference.trim().toUpperCase();
  const entry = manifest.find((m) => m.reference === ref);
  if (!entry) return { result: "not_on_manifest" };
  if (entry.status === "boarded") return { result: "already_boarded", entry };
  if (entry.status !== "valid") return { result: entry.status, entry };
  return { result: "boarded_offline", entry };
}

export async function queueBoarding(tripId: string, reference: string) {
  const d = await db();
  await d.put("boardings", {
    id: `${tripId}:${reference}`,
    tripId,
    reference,
    at: Date.now(),
  } satisfies QueuedBoarding);
  const m = await getManifest(tripId);
  if (m)
    await saveManifest(
      tripId,
      m.map((e) => (e.reference === reference ? { ...e, status: "boarded" } : e)),
    );
}

export async function pendingBoardings(): Promise<QueuedBoarding[]> {
  return (await (await db()).getAll("boardings")) as QueuedBoarding[];
}

export async function flushBoardings(send: (b: QueuedBoarding) => Promise<{ ok: boolean; result?: string }>) {
  const d = await db();
  const results: { reference: string; result: string }[] = [];
  for (const b of (await d.getAll("boardings")) as QueuedBoarding[]) {
    const r = await send(b);
    if (!r.ok) break; // Still offline or signed out: keep the rest queued.
    await d.delete("boardings", b.id);
    results.push({ reference: b.reference, result: r.result ?? "boarded" });
  }
  return results;
}

/** Pull the reference out of whatever the QR holds (the bare reference, or a URL ending in it). */
export function ticketRefFromScan(text: string): string | null {
  const m = text.toUpperCase().match(/JMT-[A-Z]{2}-[A-Z]{2}-\d{6}-\d{1,2}/);
  return m ? m[0] : null;
}
