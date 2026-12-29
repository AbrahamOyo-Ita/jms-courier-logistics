"use client";

import { openDB, type IDBPDatabase } from "idb";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { appendTrackingEvent } from "@/server/actions/tracking";
import { markRiderArrival } from "@/server/actions/phase6";
import type { ShipmentStatus } from "@/lib/tracking/statuses";

export type PendingScan = {
  kind?: "scan";
  id: string;
  shipmentId: string;
  status: ShipmentStatus;
  note?: string;
  city?: string;
  deliveryCode?: string;
  photo?: Blob;
  signature?: Blob;
  createdAt: number;
};
export type PendingArrival = {
  kind: "arrival";
  id: string;
  jobId: string;
  shipmentId: string;
  createdAt: number;
};
type PendingAction = PendingScan | PendingArrival;
const STORE = "scans";
let dbPromise: Promise<IDBPDatabase> | null = null;
function db() {
  return (dbPromise ??= openDB("jms-rider-outbox", 1, {
    upgrade(database) {
      if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE, { keyPath: "id" });
    },
  }));
}
function changed() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("jms-outbox-change"));
}
export async function listPendingScans(): Promise<PendingAction[]> {
  return (await (await db()).getAll(STORE)).sort((a: PendingAction, b: PendingAction) => a.createdAt - b.createdAt);
}
export async function enqueueScan(scan: Omit<PendingScan, "id" | "createdAt">): Promise<string> {
  const id = crypto.randomUUID();
  await (await db()).put(STORE, { ...scan, kind: "scan", id, createdAt: Date.now() });
  changed();
  return id;
}
export async function enqueueArrival(jobId: string, shipmentId: string): Promise<string> {
  const id = crypto.randomUUID();
  await (await db()).put(STORE, { kind: "arrival", jobId, shipmentId, id, createdAt: Date.now() });
  changed();
  return id;
}

async function upload(
  blob: Blob | undefined,
  shipmentId: string,
  userId: string,
  kind: "photo" | "signature" | "pickup",
  actionId: string,
) {
  if (!blob) return undefined;
  if (blob.size > 5_000_000) throw new Error("A queued image exceeds 5 MB.");
  const ext = blob.type === "image/jpeg" ? "jpg" : blob.type === "image/png" ? "png" : "webp";
  const path = `${shipmentId}/${userId}/${kind}-${actionId}.${ext}`;
  const { error } = await getSupabaseBrowserClient()
    .storage.from("shipment-media")
    .upload(path, blob, { contentType: blob.type, upsert: false });
  if (
    error &&
    !(error as { statusCode?: string }).statusCode?.includes("409") &&
    !/duplicate|already exists/i.test(error.message)
  )
    throw new Error("Could not upload queued proof.");
  return path;
}

export async function syncPendingScans(): Promise<{ synced: number; pending: number; error?: string }> {
  const scans = await listPendingScans();
  if (!navigator.onLine || !scans.length) return { synced: 0, pending: scans.length };
  const { data } = await getSupabaseBrowserClient().auth.getUser();
  if (!data.user) return { synced: 0, pending: scans.length, error: "Sign in to sync queued scans." };
  let synced = 0;
  for (const scan of scans) {
    try {
      if (scan.kind === "arrival") {
        const result = await markRiderArrival(scan.jobId);
        if (!result.ok) return { synced, pending: scans.length - synced, error: result.message };
        await (await db()).delete(STORE, scan.id);
        synced++;
        changed();
        continue;
      }
      const photoPath = await upload(
        scan.photo,
        scan.shipmentId,
        data.user.id,
        scan.status === "collected" ? "pickup" : "photo",
        scan.id,
      );
      const signaturePath = await upload(scan.signature, scan.shipmentId, data.user.id, "signature", scan.id);
      const result = await appendTrackingEvent({
        shipmentId: scan.shipmentId,
        status: scan.status,
        city: scan.city,
        note: scan.note,
        deliveryCode: scan.deliveryCode,
        photoPath,
        signaturePath,
        clientActionId: scan.id,
      });
      if (!result.ok) return { synced, pending: scans.length - synced, error: result.message };
      await (await db()).delete(STORE, scan.id);
      synced++;
      changed();
    } catch (error) {
      return { synced, pending: scans.length - synced, error: (error as Error).message };
    }
  }
  return { synced, pending: 0 };
}
