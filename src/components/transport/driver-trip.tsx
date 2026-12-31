"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, MapPin, Navigation, XCircle } from "lucide-react";

import { saveManifest, type ManifestEntry } from "@/lib/transport/driver-outbox";
import { TRIP_STATUS_META, nextStatuses, primaryNext, type TripPhase } from "@/lib/transport/trip-status";
import { recordTripLocation, updateTripStatus } from "@/server/actions/transport-ops";
import { confirmDialog } from "@/components/ui/confirm-dialog";
import { NumberInput } from "@/components/ui/number-input";

/**
 * Trip controls for drivers and operator staff (Phase 12): the next status as one big
 * button, plus delay and cancel. Every change is validated by the trip state machine in
 * Postgres and notifies passengers.
 */
export function TripControls({
  tripId,
  phase,
  canCancel = true,
}: {
  tripId: string;
  phase: TripPhase;
  canCancel?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [panel, setPanel] = React.useState<"delay" | "cancel" | null>(null);
  const next = primaryNext(phase);
  const allowed = nextStatuses(phase);

  function send(status: string, extra: Record<string, unknown> = {}) {
    setMsg(null);
    start(async () => {
      const pos = await currentPosition();
      const r = await updateTripStatus({ tripId, status, ...pos, ...extra });
      setMsg({ ok: r.ok, text: r.message ?? "" });
      if (r.ok) {
        setPanel(null);
        router.refresh();
      }
    });
  }

  if (!allowed.length)
    return (
      <p className="text-sm text-muted-foreground">
        This trip is {TRIP_STATUS_META[phase].label.toLowerCase()}. No further updates.
      </p>
    );
  return (
    <div className="space-y-3">
      {next ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => send(next)}
          className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-blue-700 px-6 text-base font-bold text-white disabled:opacity-60"
        >
          {pending ? (
            <Loader2 className="size-5 animate-spin" aria-hidden />
          ) : (
            <Navigation className="size-5" aria-hidden />
          )}
          {TRIP_STATUS_META[next].action}
        </button>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {allowed.includes("delayed") ? (
          <button
            type="button"
            onClick={() => setPanel(panel === "delay" ? null : "delay")}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-amber-300 px-4 text-sm font-semibold text-amber-800"
          >
            <AlertTriangle className="size-4" aria-hidden /> Report a delay
          </button>
        ) : null}
        {canCancel && allowed.includes("cancelled") ? (
          <button
            type="button"
            onClick={() => setPanel(panel === "cancel" ? null : "cancel")}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-red-300 px-4 text-sm font-semibold text-red-700"
          >
            <XCircle className="size-4" aria-hidden /> Cancel trip
          </button>
        ) : null}
      </div>
      {panel ? (
        <form
          className="space-y-2 rounded-2xl border p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            if (panel === "delay")
              send("delayed", { delayMinutes: Number(d.get("minutes")), note: String(d.get("note")) });
            else if (
              await confirmDialog({
                title: "Cancel this trip?",
                description: "Every passenger is refunded in full and notified.",
                confirmLabel: "Cancel trip",
                danger: true,
              })
            )
              send("cancelled", { note: String(d.get("note")) });
          }}
        >
          {panel === "delay" ? (
            <label className="block text-sm font-medium">
              Minutes late
              <NumberInput
                name="minutes"
                min={1}
                max={4320}
                required
                defaultValue={15}
                className="mt-1 h-11 w-full rounded-xl border bg-background px-3"
              />
            </label>
          ) : null}
          <label className="block text-sm font-medium">
            Reason (passengers see this)
            <input
              name="note"
              required
              minLength={3}
              maxLength={300}
              className="mt-1 h-11 w-full rounded-xl border bg-background px-3"
            />
          </label>
          <button
            disabled={pending}
            className={`h-11 rounded-xl px-4 text-sm font-bold text-white ${panel === "delay" ? "bg-amber-700" : "bg-red-700"}`}
          >
            {panel === "delay" ? "Send delay" : "Cancel and refund everyone"}
          </button>
        </form>
      ) : null}
      {msg ? (
        <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>
          {msg.text}
        </p>
      ) : null}
    </div>
  );
}

async function currentPosition(): Promise<{ lat?: number; lng?: number }> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return {};
  return new Promise((resolve) =>
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve({}),
      { timeout: 4000, maximumAge: 60_000 },
    ),
  );
}

/**
 * Live GPS while the trip page is open, with Screen Wake Lock. A PWA cannot track in
 * the background (A2), so the driver is told to keep JMS open.
 */
export function TripLocationShare({ tripId, active }: { tripId: string; active: boolean }) {
  const [on, setOn] = React.useState(false);
  const [message, setMessage] = React.useState("Location sharing is off.");
  const last = React.useRef(0);
  React.useEffect(() => {
    if (!on || !active) return;
    if (!navigator.geolocation) {
      setMessage("Location is unavailable on this device.");
      return;
    }
    let lock: WakeLockSentinel | null = null;
    const wake = async () => {
      try {
        if ("wakeLock" in navigator && document.visibilityState === "visible")
          lock = await navigator.wakeLock.request("screen");
      } catch {
        setMessage("Keep JMS open and the screen on while driving: wake lock is unavailable.");
      }
    };
    const onVis = () => document.visibilityState === "visible" && void wake();
    void wake();
    document.addEventListener("visibilitychange", onVis);
    const watch = navigator.geolocation.watchPosition(
      (p) => {
        const now = Date.now();
        if (now - last.current < 15_000) return;
        last.current = now;
        void recordTripLocation({
          tripId,
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          heading: p.coords.heading,
          speedKmh: p.coords.speed !== null ? p.coords.speed * 3.6 : null,
          accuracyM: p.coords.accuracy,
        }).then((r) =>
          setMessage(
            r.ok
              ? `Sharing location. Last sent ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}.`
              : r.message,
          ),
        );
      },
      () => setMessage("Allow location access so passengers can follow the trip."),
      { enableHighAccuracy: true, maximumAge: 10_000 },
    );
    return () => {
      navigator.geolocation.clearWatch(watch);
      document.removeEventListener("visibilitychange", onVis);
      void lock?.release();
    };
  }, [on, active, tripId]);
  if (!active) return <p className="text-sm text-muted-foreground">Location sharing starts when boarding begins.</p>;
  return (
    <div className="space-y-2">
      <p className="rounded-xl bg-gold-100 p-3 text-sm text-navy-950">
        Keep JMS open while on a trip. Phones stop sharing location when the app is closed or in the background.
      </p>
      <label className="flex items-center gap-3 text-sm font-semibold">
        <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} className="size-5" />
        <MapPin className="size-4" aria-hidden /> Share live location with passengers
      </label>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {message}
      </p>
    </div>
  );
}

/** Caches the manifest on this device so boarding works offline. */
export function CacheManifest({ tripId, entries }: { tripId: string; entries: ManifestEntry[] }) {
  React.useEffect(() => {
    void saveManifest(tripId, entries);
  }, [tripId, entries]);
  return null;
}
