"use client";

import * as React from "react";
import { Check, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { PASSWORD_MIN_LENGTH, passwordStrength } from "@/lib/auth/password";

const BAR = ["bg-danger", "bg-danger", "bg-warning", "bg-blue-500", "bg-success"] as const;
const TEXT = ["text-danger", "text-danger", "text-[#9a5a00]", "text-blue-700", "text-[#0f6b32]"] as const;

/**
 * Live password strength (the same `passwordStrength` the server schema uses, so the
 * meter and the server always agree). `context` holds the email and name so personal
 * words are marked down.
 */
export function StrengthMeter({ password, context = [], id }: { password: string; context?: string[]; id?: string }) {
  const s = React.useMemo(() => passwordStrength(password, context), [password, context]);
  const empty = password.length === 0;
  return (
    <div id={id} className="flex flex-col gap-2" data-slot="strength-meter">
      <div className="flex gap-1.5" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 flex-1 rounded-full bg-slate-100 transition-colors duration-300 motion-reduce:transition-none",
              !empty && i < Math.max(1, s.score) && BAR[s.score],
            )}
          />
        ))}
      </div>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs" aria-live="polite">
        {empty ? (
          <span className="text-slate-600">Use {PASSWORD_MIN_LENGTH}+ characters. A short phrase works well.</span>
        ) : (
          <>
            <span className={cn("font-semibold", TEXT[s.score])}>
              Strength: {s.label}
              {s.acceptable ? "" : " (not strong enough yet)"}
            </span>
            {s.feedback[0] ? <span className="text-slate-600">{s.feedback[0]}</span> : null}
          </>
        )}
      </p>
      {!empty ? (
        <ul className="grid grid-cols-1 gap-1 text-xs text-slate-600 sm:grid-cols-2">
          <Rule ok={password.length >= PASSWORD_MIN_LENGTH}>{PASSWORD_MIN_LENGTH} or more characters</Rule>
          <Rule ok={s.acceptable}>Hard to guess</Rule>
        </ul>
      ) : null}
    </div>
  );
}

function Rule({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className={cn("flex items-center gap-1.5", ok && "text-[#0f6b32]")}>
      {ok ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5 text-slate-400" aria-hidden />}
      {children}
      <span className="sr-only">{ok ? "(done)" : "(not yet)"}</span>
    </li>
  );
}
