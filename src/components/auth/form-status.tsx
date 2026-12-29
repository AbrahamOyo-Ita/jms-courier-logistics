import * as React from "react";
import { AlertTriangle, CheckCircle2, Info, OctagonAlert } from "lucide-react";

import { cn } from "@/lib/utils";

type Tone = "error" | "success" | "info" | "warning";

const STYLES: Record<Tone, { box: string; icon: React.ElementType }> = {
  error: { box: "border-danger/25 bg-[#fdecec] text-[#8f1d1d]", icon: OctagonAlert },
  success: { box: "border-success/25 bg-[#e3f6ea] text-[#0f5a2b]", icon: CheckCircle2 },
  info: { box: "border-blue-500/20 bg-[#eaf0fd] text-blue-800", icon: Info },
  warning: { box: "border-warning/30 bg-gold-100 text-[#6b3f00]", icon: AlertTriangle },
};

/**
 * Form-level message (errors announce immediately with role="alert"; others are polite).
 * Renders an empty live region when there is nothing to say, so the first message is
 * still announced.
 */
export function FormStatus({
  tone = "error",
  title,
  children,
  action,
  className,
}: {
  tone?: Tone;
  title?: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const has = Boolean(title || children);
  const { box, icon: Icon } = STYLES[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} aria-live={tone === "error" ? "assertive" : "polite"}>
      {has ? (
        <div className={cn("flex gap-3 rounded-2xl border p-3.5 text-sm", box, className)}>
          <Icon className="mt-0.5 size-4.5 shrink-0" aria-hidden />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {title ? <p className="font-semibold">{title}</p> : null}
            {children ? <div className="leading-relaxed">{children}</div> : null}
            {action ? <div className="mt-1.5">{action}</div> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
