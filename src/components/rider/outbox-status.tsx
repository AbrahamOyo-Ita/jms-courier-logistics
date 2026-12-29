"use client";

import * as React from "react";
import { CloudUpload } from "lucide-react";
import { listPendingScans, syncPendingScans } from "@/lib/rider/outbox";

export function OutboxStatus() {
  const [count, setCount] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  React.useEffect(() => {
    let live = true;
    const refresh = () => {
      void listPendingScans().then((items) => {
        if (live) setCount(items.length);
      });
    };
    const sync = () => {
      if (!navigator.onLine) return;
      setBusy(true);
      void syncPendingScans()
        .then((result) => {
          if (live) {
            setBusy(false);
            setCount(result.pending);
            setMessage(
              result.error ?? (result.synced ? `${result.synced} scan${result.synced === 1 ? "" : "s"} synced.` : ""),
            );
          }
        })
        .catch(() => {
          if (live) {
            setBusy(false);
            setMessage("Could not sync queued scans. Try again.");
          }
        });
    };
    refresh();
    window.addEventListener("jms-outbox-change", refresh);
    window.addEventListener("online", sync);
    if (navigator.onLine) sync();
    return () => {
      live = false;
      window.removeEventListener("jms-outbox-change", refresh);
      window.removeEventListener("online", sync);
    };
  }, []);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card px-4 py-3 text-sm">
      <CloudUpload className="size-4 text-blue-700 dark:text-highlight" />
      <strong>{count} pending sync</strong>
      <span className="text-xs text-muted-foreground">Scans stay on this device until sent.</span>
      {count > 0 && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void syncPendingScans()
              .then((result) => {
                setBusy(false);
                setCount(result.pending);
                setMessage(result.error ?? "Sync complete.");
              })
              .catch(() => {
                setBusy(false);
                setMessage("Could not sync queued scans. Try again.");
              });
          }}
          className="ml-auto rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
        >
          {busy ? "Syncing…" : "Sync now"}
        </button>
      )}
      {message && (
        <span role="status" className="w-full text-xs text-muted-foreground">
          {message}
        </span>
      )}
    </div>
  );
}
