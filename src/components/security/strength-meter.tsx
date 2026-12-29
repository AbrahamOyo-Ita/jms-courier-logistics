"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { passwordStrength } from "@/lib/auth/password";

const BAR = ["bg-danger", "bg-danger", "bg-warning", "bg-blue-500", "bg-success"] as const;
const TEXT = [
  "text-[#a51b1b] dark:text-[#f58a8a]",
  "text-[#a51b1b] dark:text-[#f58a8a]",
  "text-[#8a4b00] dark:text-[#f5b453]",
  "text-blue-700 dark:text-blue-500",
  "text-[#0f6b32] dark:text-[#5fd38a]",
] as const;

/** Live strength meter. Uses the same estimator as the server-side schema. */
export function StrengthMeter({ password, context = [], id }: { password: string; context?: string[]; id?: string }) {
  const s = React.useMemo(() => passwordStrength(password, context), [password, context]);
  if (!password) return null;
  return (
    <div id={id} className="flex flex-col gap-2" aria-live="polite">
      <div className="grid grid-cols-4 gap-1.5" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 rounded-full transition-colors duration-200",
              s.score >= i ? BAR[s.score] : "bg-muted",
            )}
          />
        ))}
      </div>
      <p className="text-xs">
        <span className={cn("font-semibold", TEXT[s.score])}>Strength: {s.label}</span>
        {s.feedback[0] ? <span className="text-muted-foreground"> · {s.feedback[0]}</span> : null}
      </p>
    </div>
  );
}
