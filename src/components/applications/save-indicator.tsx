"use client";

import { AlertCircle, Check, CloudOff, Loader2 } from "lucide-react";

import type { SaveState } from "@/lib/applications/draft";
import { cn } from "@/lib/utils";

const COPY: Record<Exclude<SaveState, "idle">, string> = {
  saving: "Saving…",
  "saved-server": "Saved",
  "saved-device": "Saved on this device",
  error: "Not saved",
};

/** Announces save progress politely; "on this device" is said plainly when there is no account yet. */
export function SaveIndicator({ state, live, className }: { state: SaveState; live: boolean; className?: string }) {
  const label = state === "idle" ? (live ? "Progress saves as you go" : "Progress saves on this device") : COPY[state];
  const Icon =
    state === "saving"
      ? Loader2
      : state === "error"
        ? AlertCircle
        : state === "saved-device" || !live
          ? CloudOff
          : Check;
  return (
    <p
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        state === "error"
          ? "border-danger/30 text-danger"
          : "border-border bg-card text-slate-600 dark:text-muted-foreground",
        className,
      )}
    >
      <Icon className={cn("size-3.5", state === "saving" && "animate-spin motion-reduce:animate-none")} aria-hidden />
      {label}
    </p>
  );
}
