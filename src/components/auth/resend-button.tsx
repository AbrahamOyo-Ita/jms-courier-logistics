"use client";

import * as React from "react";
import { RotateCw } from "lucide-react";

import type { AuthActionResult } from "@/lib/auth/schemas";
import { RESEND_COOLDOWN_SECONDS, cooldownRemaining, formatCountdown } from "@/lib/auth-flows/flows";
import { Button, type ButtonProps } from "@/components/ui/button";

/**
 * "Resend" with a visible cooldown. The server rate-limits as well; this just stops
 * people hammering the button and tells them how long to wait. A server `rate_limited`
 * answer extends the cooldown to what the server said.
 */
export function ResendButton({
  onResend,
  label = "Resend",
  cooldownSeconds = RESEND_COOLDOWN_SECONDS,
  startCoolingDown = false,
  onResult,
  ...props
}: Omit<ButtonProps, "onClick" | "children"> & {
  onResend: () => Promise<AuthActionResult>;
  label?: string;
  cooldownSeconds?: number;
  /** Start in cooldown (a code or email was just sent). */
  startCoolingDown?: boolean;
  onResult?: (result: AuthActionResult) => void;
}) {
  const [until, setUntil] = React.useState<{ at: number; seconds: number } | null>(() =>
    startCoolingDown ? { at: Date.now(), seconds: cooldownSeconds } : null,
  );
  const [now, setNow] = React.useState(() => Date.now());
  const [pending, setPending] = React.useState(false);
  const remaining = until ? cooldownRemaining(until.at, now, until.seconds) : 0;

  React.useEffect(() => {
    if (remaining <= 0) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [remaining]);

  return (
    <Button
      type="button"
      variant="outline"
      {...props}
      loading={pending}
      disabled={props.disabled || remaining > 0}
      onClick={async () => {
        setPending(true);
        try {
          const res = await onResend();
          const t = Date.now();
          setNow(t);
          if (res.status === "ok") setUntil({ at: t, seconds: cooldownSeconds });
          if (res.status === "rate_limited")
            setUntil({ at: t, seconds: Math.max(cooldownSeconds, res.retryAfterSeconds) });
          onResult?.(res);
        } finally {
          setPending(false);
        }
      }}
    >
      {!pending ? <RotateCw aria-hidden /> : null}
      {remaining > 0 ? (
        <span>
          {label} in <span className="font-mono tabular-nums">{formatCountdown(remaining)}</span>
        </span>
      ) : (
        label
      )}
    </Button>
  );
}
