"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CameraCapture } from "@/components/ui/camera-capture";
import { Scanner } from "@/components/ui/scanner";
import { enqueueScan, syncPendingScans } from "@/lib/rider/outbox";

export function PickupScan({ shipmentId, trackingId }: { shipmentId: string; trackingId: string }) {
  const router = useRouter();
  const [scanned, setScanned] = React.useState("");
  const [photo, setPhoto] = React.useState<Blob | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const match = scanned.toUpperCase().includes(trackingId.toUpperCase());
  async function confirm() {
    if (!match || !photo) return;
    setBusy(true);
    setMessage("");
    try {
      await enqueueScan({ shipmentId, status: "collected", photo, note: "Rider pickup with parcel scan" });
      const result = await syncPendingScans();
      setMessage(
        result.pending
          ? "Pickup saved on this device. It will sync when online."
          : "Pickup confirmed and tracking updated.",
      );
      if (!result.pending) router.refresh();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4 rounded-[24px] border bg-card p-5 sm:p-6">
      <div>
        <h3 className="font-display text-lg font-bold">Confirm parcel pickup</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Scan the JMS label, capture the parcel, then confirm the handover.
        </p>
      </div>
      <Scanner
        onScan={(result) => setScanned(result.text)}
        hint="Point at the QR code or enter the tracking ID below."
      />
      <label className="block text-sm font-medium">
        Tracking ID
        <input
          value={scanned}
          onChange={(event) => setScanned(event.target.value)}
          className="mt-1 h-11 w-full rounded-xl border bg-background px-3 font-mono text-sm uppercase"
          placeholder={trackingId}
        />
      </label>
      {scanned && (
        <p className={`text-xs font-semibold ${match ? "text-emerald-700" : "text-red-700"}`}>
          {match ? "Label matches this job" : "This label does not match the assigned shipment"}
        </p>
      )}
      <div>
        <p className="mb-2 text-sm font-medium">Parcel photo</p>
        <CameraCapture onCapture={setPhoto} label="Take parcel photo" />
        {photo && <p className="mt-1 text-xs text-emerald-700">Photo ready</p>}
      </div>
      <button
        type="button"
        onClick={() => void confirm()}
        disabled={busy || !photo || !match}
        className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50"
      >
        {busy ? "Confirming…" : "Confirm pickup"}
      </button>
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
    </div>
  );
}
