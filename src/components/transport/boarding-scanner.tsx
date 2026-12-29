"use client";

import * as React from "react";
import { CheckCircle2, CloudOff, XCircle } from "lucide-react";

import { Scanner } from "@/components/ui/scanner";
import {
  checkOffline,
  flushBoardings,
  getManifest,
  pendingBoardings,
  queueBoarding,
  ticketRefFromScan,
} from "@/lib/transport/driver-outbox";
import { boardTicket } from "@/server/actions/transport-ops";
import { SelectField } from "@/components/ui/form-fields";

type Outcome = { ok: boolean; title: string; detail?: string; offline?: boolean };

const LABEL: Record<string, string> = {
  boarded: "Boarded",
  boarded_offline: "Boarded (will sync)",
  already_boarded: "Already boarded",
  wrong_trip: "Wrong trip",
  cancelled: "Ticket cancelled",
  not_found: "Ticket not found",
  not_on_manifest: "Not on this trip's manifest",
  boarding_closed: "Boarding is closed",
  no_show: "Marked no-show",
};

/** QR boarding scan (Phase 12). Works offline against the cached manifest. */
export function BoardingScanner({ trips }: { trips: { id: string; label: string }[] }) {
  const [tripId, setTripId] = React.useState(trips[0]?.id ?? "");
  const [outcome, setOutcome] = React.useState<Outcome | null>(null);
  const [queued, setQueued] = React.useState(0);
  const busy = React.useRef(false);

  const sync = React.useCallback(async () => {
    if (!navigator.onLine) return;
    await flushBoardings(async (b) => {
      const r = await boardTicket({ tripId: b.tripId, reference: b.reference }).catch(() => null);
      return r && r.ok ? { ok: true, result: r.result } : { ok: false };
    });
    setQueued((await pendingBoardings()).length);
  }, []);

  React.useEffect(() => {
    void pendingBoardings().then((p) => setQueued(p.length));
    void sync();
    const onVis = () => document.visibilityState === "visible" && void sync();
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("online", sync);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [sync]);

  async function onScan(text: string) {
    if (busy.current || !tripId) return;
    busy.current = true;
    try {
      const ref = ticketRefFromScan(text);
      if (!ref)
        return setOutcome({
          ok: false,
          title: "Not a JMS ticket",
          detail: "Scan the QR code on the passenger's JMS ticket.",
        });
      if (navigator.onLine) {
        const r = await boardTicket({ tripId, reference: ref }).catch(() => null);
        if (r?.ok) {
          return setOutcome({
            ok: r.result === "boarded",
            title: LABEL[r.result] ?? r.result,
            detail: r.name ? `${r.name} · seat ${r.seat}` : ref,
          });
        }
        if (r && !r.ok) return setOutcome({ ok: false, title: r.message });
      }
      const manifest = await getManifest(tripId);
      if (!manifest)
        return setOutcome({
          ok: false,
          title: "No signal and no saved manifest",
          detail: "Open the trip once while online to save its manifest.",
        });
      const check = checkOffline(manifest, ref);
      if (check.result === "boarded_offline") {
        await queueBoarding(tripId, ref);
        setQueued((await pendingBoardings()).length);
      }
      setOutcome({
        ok: check.result === "boarded_offline",
        title: LABEL[check.result] ?? check.result,
        detail: check.entry ? `${check.entry.name} · seat ${check.entry.seat}` : ref,
        offline: true,
      });
    } finally {
      setTimeout(() => (busy.current = false), 1500);
    }
  }

  if (!trips.length) return <p className="text-sm text-muted-foreground">You have no trips open for boarding.</p>;
  return (
    <div className="space-y-4">
      <label className="block text-sm font-medium">
        Trip
        <SelectField
          value={tripId}
          onChange={(e) => setTripId(e.target.value)}
          className="mt-1 h-12 w-full rounded-xl border bg-background px-3 text-sm"
        >
          {trips.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </SelectField>
      </label>
      <Scanner
        continuous
        formats={["qr_code"]}
        hint="Point the camera at the passenger's ticket QR code."
        onScan={(r) => void onScan(r.text)}
      />
      {outcome ? (
        <div
          role="status"
          aria-live="assertive"
          className={`flex items-start gap-3 rounded-2xl p-4 ${outcome.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-900"}`}
        >
          {outcome.ok ? (
            <CheckCircle2 className="size-6 shrink-0" aria-hidden />
          ) : (
            <XCircle className="size-6 shrink-0" aria-hidden />
          )}
          <div>
            <p className="text-lg font-bold">{outcome.title}</p>
            {outcome.detail ? <p className="text-sm">{outcome.detail}</p> : null}
          </div>
        </div>
      ) : null}
      {queued ? (
        <p className="flex items-center gap-2 text-sm text-amber-800">
          <CloudOff className="size-4" aria-hidden /> {queued} boarding{queued === 1 ? "" : "s"} waiting to sync. They
          send automatically when you&apos;re back online.
        </p>
      ) : null}
    </div>
  );
}
