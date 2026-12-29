"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ScanLine } from "lucide-react";
import { Scanner } from "@/components/ui/scanner";
import { appendTrackingEvent } from "@/server/actions/tracking";

export function PartnerHandover({ jobs }: { jobs: { shipmentId: string; trackingId: string }[] }) {
  const router = useRouter();
  const [input, setInput] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [done, setDone] = React.useState<string[]>([]);
  const match = jobs.find((job) => input.toUpperCase().includes(job.trackingId));
  async function record() {
    if (!match) return;
    setBusy(true);
    setMessage("");
    const result = await appendTrackingEvent({
      shipmentId: match.shipmentId,
      status: "collected",
      note: "Courier partner batch handover",
      clientActionId: crypto.randomUUID(),
    });
    setBusy(false);
    if (result.ok) {
      setDone((list) => [...new Set([...list, match.trackingId])]);
      setInput("");
      setMessage(`${match.trackingId} scanned at handover.`);
      router.refresh();
    } else setMessage(result.message);
  }
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-10">
      <header className="rounded-[28px] bg-[#071c45] p-7 text-white">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]">
          <ScanLine className="size-6" />
        </span>
        <h2 className="font-display text-3xl font-bold">Batch handover</h2>
        <p className="mt-2 text-sm text-[#c2d0ed]">
          Scan labels for accepted line-haul contracts. Each confirmed scan adds a tracking event.
        </p>
      </header>
      <section className="rounded-[24px] border bg-card p-5">
        <Scanner
          continuous
          onScan={(result) => setInput(result.text)}
          hint="Scan a QR code or enter a tracking ID below."
        />
        <label className="mt-4 block text-sm font-medium">
          Tracking ID
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            className="mt-1 h-11 w-full rounded-xl border bg-background px-3 font-mono uppercase"
          />
        </label>
        {input && (
          <p className={`mt-2 text-xs font-semibold ${match ? "text-emerald-700" : "text-red-700"}`}>
            {match ? "Matches an accepted contract" : "No accepted contract matches this label"}
          </p>
        )}
        <button
          type="button"
          onClick={() => void record()}
          disabled={busy || !match || Boolean(match && done.includes(match.trackingId))}
          className="mt-4 h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50"
        >
          {busy ? "Recording…" : "Confirm handover scan"}
        </button>
        {message && (
          <p role="status" className="mt-3 text-sm">
            {message}
          </p>
        )}
      </section>
      <section className="rounded-[24px] border bg-card p-5">
        <h3 className="font-display text-lg font-bold">This session</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {done.length} scanned · {jobs.length} accepted contracts available
        </p>
        <div className="mt-3 divide-y">
          {done.map((id) => (
            <p key={id} className="py-2 font-mono text-sm text-emerald-800">
              ✓ {id}
            </p>
          ))}
          {done.length === 0 && <p className="py-4 text-sm text-muted-foreground">No scans yet.</p>}
        </div>
      </section>
    </div>
  );
}
