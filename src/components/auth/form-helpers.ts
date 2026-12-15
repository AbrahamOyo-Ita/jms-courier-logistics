"use client";

import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

import type { AuthActionResult } from "@/lib/auth/schemas";

export type StatusMessage = { tone: "error" | "warning" | "success" | "info"; text: string; code?: string } | null;

/** Puts server field errors on the form and focuses the first one. Returns true if any. */
export function applyFieldErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fieldErrors: Record<string, string[] | undefined>,
): boolean {
  let first = true;
  let any = false;
  for (const [key, messages] of Object.entries(fieldErrors)) {
    const message = messages?.[0];
    if (!message) continue;
    any = true;
    setError(key as Path<T>, { message }, { shouldFocus: first });
    first = false;
  }
  return any;
}

/** Form-level message for a non-ok, non-invalid result. */
export function statusFromResult(res: AuthActionResult): StatusMessage {
  switch (res.status) {
    case "ok":
      return res.message ? { tone: "success", text: res.message } : null;
    case "invalid":
      return res.message ? { tone: "error", text: res.message } : null;
    case "rate_limited":
      return { tone: "warning", text: res.message };
    case "unavailable":
      return { tone: "info", text: res.message };
    case "error":
      return { tone: "error", text: res.message, code: res.code };
  }
}
