"use client";

import * as React from "react";
import { MapPin, ShieldAlert } from "lucide-react";
import { recordRiderLocation } from "@/server/actions/phase6";

export function LiveLocation({ shipmentId }: { shipmentId: string }) {
  const [enabled, setEnabled] = React.useState(false);
  const [message, setMessage] = React.useState("Location sharing is off.");
  const lastSent = React.useRef(0);
  React.useEffect(() => {
    if (!enabled) return;
    if (!navigator.geolocation) {
      setMessage("Location is unavailable on this device.");
      return;
    }
    let wakeLock: WakeLockSentinel | null = null;
    const requestWake = async () => {
      try {
        if ("wakeLock" in navigator && document.visibilityState === "visible")
          wakeLock = await navigator.wakeLock.request("screen");
      } catch {
        setMessage("Keep JMS open while delivering; screen wake lock is unavailable.");
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") void requestWake();
    };
    void requestWake();
    document.addEventListener("visibilitychange", onVisibility);
    const watch = navigator.geolocation.watchPosition(
      (position) => {
        const now = Date.now();
        if (now - lastSent.current < 12_000) return;
        lastSent.current = now;
        void recordRiderLocation(shipmentId, position.coords.latitude, position.coords.longitude).then((result) => {
          setMessage(
            result.ok
              ? `Location updated at ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}.`
              : result.message,
          );
        });
      },
      (error) =>
        setMessage(
          error.code === 1 ? "Allow location access to share your route." : "Waiting for a reliable GPS position.",
        ),
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
    );
    return () => {
      navigator.geolocation.clearWatch(watch);
      document.removeEventListener("visibilitychange", onVisibility);
      void wakeLock?.release();
    };
  }, [enabled, shipmentId]);
  return (
    <div className="rounded-[24px] border bg-card p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
          <MapPin className="size-5" />
        </span>
        <div className="flex-1">
          <h3 className="font-display text-lg font-bold">Live delivery location</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Updates about every 12 seconds while this page is open. Keep JMS open during delivery.
          </p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setEnabled((value) => !value)}
          aria-pressed={enabled}
          className={`h-11 rounded-xl px-5 text-sm font-bold ${enabled ? "bg-emerald-100 text-emerald-900" : "bg-blue-700 text-white"}`}
        >
          {enabled ? "Stop sharing" : "Start sharing"}
        </button>
        <span role="status" className="text-xs text-muted-foreground">
          {message}
        </span>
      </div>
      <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldAlert className="size-4" />
        Your location stops when you leave this page or turn sharing off.
      </p>
    </div>
  );
}
