"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Clock, PlugZap } from "lucide-react";

import { cn } from "@/lib/utils";
import type { AuthActionResult } from "@/lib/auth/schemas";

/**
 * Announces the outcome of a security action. Errors use role="alert" so screen readers
 * read them at once; success uses role="status". "Invalid" results are shown on the fields.
 */
export function FormStatus({ result, className }: { result: AuthActionResult | null; className?: string }) {
  if (!result || result.status === "invalid") {
    return result?.message ? <Banner tone="error" text={result.message} className={className} /> : null;
  }
  if (result.status === "ok")
    return result.message ? <Banner tone="ok" text={result.message} className={className} /> : null;
  if (result.status === "rate_limited") return <Banner tone="wait" text={result.message} className={className} />;
  if (result.status === "unavailable") return <Banner tone="unavailable" text={result.message} className={className} />;
  return <Banner tone="error" text={result.message} className={className} />;
}

const TONES = {
  ok: { icon: CheckCircle2, cls: "border-success/30 bg-success/8 text-[#0f6b32] dark:text-[#5fd38a]" },
  error: { icon: AlertCircle, cls: "border-danger/30 bg-danger/8 text-[#a51b1b] dark:text-[#f58a8a]" },
  wait: { icon: Clock, cls: "border-warning/30 bg-warning/8 text-[#8a4b00] dark:text-[#f5b453]" },
  unavailable: { icon: PlugZap, cls: "border-blue-500/25 bg-accent text-accent-foreground" },
} as const;

function Banner({ tone, text, className }: { tone: keyof typeof TONES; text: string; className?: string }) {
  const { icon: Icon, cls } = TONES[tone];
  return (
    <p
      role={tone === "ok" ? "status" : "alert"}
      className={cn("flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm font-medium", cls, className)}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{text}</span>
    </p>
  );
}

/** Copies server field errors onto a React Hook Form instance. */
export function applyFieldErrors(
  result: AuthActionResult,
  setError: (name: never, error: { message: string }) => void,
): boolean {
  if (result.status !== "invalid") return false;
  for (const [k, v] of Object.entries(result.fieldErrors)) {
    if (v?.[0]) setError(k as never, { message: v[0] });
  }
  return true;
}
