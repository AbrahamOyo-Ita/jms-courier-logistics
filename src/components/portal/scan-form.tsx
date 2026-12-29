"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { appendTrackingEvent } from "@/server/actions/tracking";
import { MILESTONES, EXCEPTIONS, STATUS_META, type ShipmentStatus } from "@/lib/tracking/statuses";
import { Button } from "@/components/ui/button";
import { CameraCapture } from "@/components/ui/camera-capture";
import { SignaturePad } from "./signature-pad";
import { enqueueScan, syncPendingScans } from "@/lib/rider/outbox";
import { SelectField } from "@/components/ui/form-fields";

export function ScanForm({ shipmentId, mode }: { shipmentId: string; mode: "staff" | "delivery" }) {
  const router = useRouter();
  const [status, setStatus] = React.useState<ShipmentStatus>(mode === "delivery" ? "delivered" : "collected");
  const [code, setCode] = React.useState("");
  const [city, setCity] = React.useState("");
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [photo, setPhoto] = React.useState<Blob | null>(null);
  const [signature, setSignature] = React.useState<Blob | null>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    if (mode === "delivery") {
      try {
        await enqueueScan({
          shipmentId,
          status,
          note: note || undefined,
          deliveryCode: status === "delivered" ? code : undefined,
          photo: photo ?? undefined,
          signature: signature ?? undefined,
        });
        const result = await syncPendingScans();
        setMessage(
          result.pending
            ? "Saved on this device. Keep JMS open to sync when online."
            : "Delivery recorded. Tracking has been updated.",
        );
        if (!result.pending) router.refresh();
      } catch {
        setMessage("Could not save this scan on your device. Check storage space and try again.");
      }
      setBusy(false);
      return;
    }
    try {
      const result = await appendTrackingEvent({
        shipmentId,
        status,
        city: city || undefined,
        note: note || undefined,
        deliveryCode: status === "delivered" ? code : undefined,
        clientActionId: crypto.randomUUID(),
      });
      if (!result.ok) throw new Error(result.message);
      setMessage("Scan recorded. The tracking timeline has been updated.");
      setCode("");
      setNote("");
      router.refresh();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4 rounded-[24px] border bg-card p-6">
      <div>
        <h3 className="font-display text-lg font-bold">{mode === "delivery" ? "Confirm delivery" : "Record a scan"}</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {mode === "delivery"
            ? "Ask the receiver for the six digit code sent to them when the parcel went out for delivery."
            : "Every scan adds a permanent entry to the shipment history."}
        </p>
      </div>
      {mode === "staff" ? (
        <label className="block text-sm font-medium">
          Status
          <SelectField
            value={status}
            onChange={(event) => setStatus(event.target.value as ShipmentStatus)}
            className="mt-1 block min-h-11 w-full rounded-xl border bg-background px-3 focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {[...MILESTONES, ...EXCEPTIONS]
              .filter((s) => s !== "booked")
              .map((s) => (
                <option key={s} value={s}>
                  {STATUS_META[s].label}
                </option>
              ))}
          </SelectField>
        </label>
      ) : null}
      {status === "delivered" ? (
        <label className="block text-sm font-medium">
          Receiver delivery code (or add a photo or signature)
          <input
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            required={mode === "delivery" && !photo && !signature}
            maxLength={6}
            className="mt-1 block min-h-11 w-full rounded-xl border bg-background px-3 font-mono tracking-widest focus-visible:ring-2 focus-visible:ring-blue-500"
          />
        </label>
      ) : null}
      {mode === "delivery" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-medium">Delivery photo (optional)</p>
            <CameraCapture onCapture={setPhoto} label="Take delivery photo" />
            {photo ? (
              <p className="mt-1 text-xs text-success" role="status">
                Photo ready to upload
              </p>
            ) : null}
          </div>
          <SignaturePad onChange={setSignature} />
        </div>
      ) : null}
      {mode === "staff" ? (
        <label className="block text-sm font-medium">
          Scan city (optional)
          <input
            value={city}
            maxLength={120}
            onChange={(event) => setCity(event.target.value)}
            className="mt-1 block min-h-11 w-full rounded-xl border bg-background px-3 focus-visible:ring-2 focus-visible:ring-blue-500"
          />
        </label>
      ) : null}
      <label className="block text-sm font-medium">
        {mode === "staff" ? "Reason or handover note (required)" : "Note (optional)"}
        <textarea
          value={note}
          maxLength={1000}
          required={mode === "staff"}
          onChange={(event) => setNote(event.target.value)}
          className="mt-1 block min-h-24 w-full rounded-xl border bg-background p-3 focus-visible:ring-2 focus-visible:ring-blue-500"
        />
      </label>
      <Button
        type="submit"
        disabled={busy || (status === "delivered" && code.length !== 6 && !photo && !signature)}
        loading={busy}
      >
        {mode === "delivery" ? "Complete delivery" : "Record scan"}
      </Button>
      {message ? (
        <p role="status" className="text-sm">
          {message}
        </p>
      ) : null}
    </form>
  );
}
