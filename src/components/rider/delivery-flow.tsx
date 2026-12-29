"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MapPinCheck, ScanLine } from "lucide-react";
import { Scanner } from "@/components/ui/scanner";
import { ScanForm } from "@/components/portal/scan-form";
import { enqueueArrival, enqueueScan, syncPendingScans } from "@/lib/rider/outbox";
import { SelectField } from "@/components/ui/form-fields";

export function DeliveryFlow({
  jobId,
  shipmentId,
  trackingId,
  arrivedAt,
}: {
  jobId: string;
  shipmentId: string;
  trackingId: string;
  arrivedAt: string | null;
}) {
  const router = useRouter();
  const [arrived, setArrived] = React.useState(Boolean(arrivedAt));
  const [scan, setScan] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const match = scan.toUpperCase().includes(trackingId.toUpperCase());
  async function markArrival() {
    setBusy(true);
    try {
      await enqueueArrival(jobId, shipmentId);
      const result = await syncPendingScans();
      setArrived(true);
      setMessage(result.pending ? "Arrival saved on this device for sync." : "Arrival recorded.");
      if (!result.pending) router.refresh();
    } catch {
      setMessage("Could not save arrival on this device.");
    } finally {
      setBusy(false);
    }
  }
  async function failed(form: FormData) {
    const reason = String(form.get("reason") ?? "").trim();
    const status = String(form.get("status")) as "delivery_attempted" | "address_issue";
    if (reason.length < 5) {
      setMessage("Add at least five characters describing the issue.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await enqueueScan({ shipmentId, status, note: reason });
      const result = await syncPendingScans();
      setMessage(
        result.pending
          ? "Delivery issue saved on this device for sync."
          : "Delivery issue recorded. Dispatch has the updated status.",
      );
      if (!result.pending) router.refresh();
    } catch {
      setMessage("Could not save the report on this device.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-5">
      <div className="rounded-[24px] border bg-card p-5">
        <div className="flex items-center gap-3">
          <MapPinCheck className="size-5 text-blue-700 dark:text-highlight" />
          <h3 className="font-display text-lg font-bold">1. Arrive at delivery</h3>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Record your arrival before asking for the receiver code.</p>
        <button
          type="button"
          disabled={arrived || busy}
          onClick={() => void markArrival()}
          className="mt-4 h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50"
        >
          {arrived ? "Arrival recorded" : "I have arrived"}
        </button>
      </div>
      {arrived && (
        <div className="rounded-[24px] border bg-card p-5">
          <div className="flex items-center gap-3">
            <ScanLine className="size-5 text-blue-700 dark:text-highlight" />
            <h3 className="font-display text-lg font-bold">2. Scan the parcel</h3>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">The label must match this assigned shipment.</p>
          <div className="mt-4">
            <Scanner onScan={(result) => setScan(result.text)} hint="Scan the parcel label or enter its tracking ID." />
          </div>
          <input
            value={scan}
            onChange={(event) => setScan(event.target.value)}
            placeholder={trackingId}
            aria-label="Scanned tracking ID"
            className="mt-4 h-11 w-full rounded-xl border bg-background px-3 font-mono text-sm uppercase"
          />
          {scan && (
            <p className={`mt-2 text-xs font-semibold ${match ? "text-emerald-700" : "text-red-700"}`}>
              {match ? "Label verified" : "This label does not match the job"}
            </p>
          )}
        </div>
      )}
      {arrived && match && (
        <>
          <div>
            <h3 className="mb-3 font-display text-lg font-bold">3. Complete delivery</h3>
            <ScanForm shipmentId={shipmentId} mode="delivery" />
          </div>
          <form action={failed} className="rounded-[24px] border bg-card p-5">
            <h3 className="font-display text-lg font-bold">Could not deliver?</h3>
            <p className="mt-1 text-sm text-muted-foreground">Record the reason so dispatch can plan the next step.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-[190px_1fr]">
              <SelectField name="status" className="h-11 rounded-xl border bg-background px-3 text-sm">
                <option value="delivery_attempted">Receiver unavailable</option>
                <option value="address_issue">Address issue</option>
              </SelectField>
              <input
                name="reason"
                required
                minLength={5}
                maxLength={1000}
                placeholder="What happened?"
                className="h-11 min-w-0 rounded-xl border bg-background px-3 text-sm"
              />
            </div>
            <button
              disabled={busy}
              className="mt-4 h-11 rounded-xl border border-red-200 px-4 text-sm font-bold text-red-700 disabled:opacity-50"
            >
              Report failed delivery
            </button>
          </form>
        </>
      )}
      {message && (
        <p role="status" className="rounded-xl border bg-card p-4 text-sm">
          {message}
        </p>
      )}
    </section>
  );
}
