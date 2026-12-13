import * as React from "react";
import { TrendingDown, TrendingUp } from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

type StatCardProps = {
  label: string;
  value: string;
  /** Optional change vs previous period, e.g. +12.4 means +12.4%. */
  delta?: number;
  hint?: string;
  icon?: React.ReactNode;
  /**
   * Marketing style: oversized outlined number (from the Shipex reference).
   * Portal style: compact KPI tile.
   */
  variant?: "portal" | "outlined";
  /** True when the figure is not yet supplied by the client (A5 rule 12). */
  placeholder?: boolean;
  className?: string;
};

function StatCard({ label, value, delta, hint, icon, variant = "portal", placeholder, className }: StatCardProps) {
  const up = delta !== undefined && delta >= 0;
  if (variant === "outlined") {
    return (
      <div
        data-slot="stat-card"
        className={cn("flex flex-col justify-between gap-6 rounded-3xl border bg-card p-7 shadow-soft", className)}
      >
        {placeholder ? <Badge variant="placeholder">[PLACEHOLDER: real figure needed]</Badge> : null}
        <p className="font-display text-[clamp(3.5rem,8vw,6rem)] leading-none font-extrabold tracking-tight text-outline text-blue-700">
          {value}
        </p>
        <p className="max-w-[24ch] text-base font-medium text-foreground">{label}</p>
      </div>
    );
  }
  return (
    <div data-slot="stat-card" className={cn("flex flex-col gap-3 rounded-2xl border bg-card p-5", className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        {icon ? (
          <span className="grid size-9 place-items-center rounded-full bg-accent text-accent-foreground [&_svg]:size-4.5">
            {icon}
          </span>
        ) : null}
      </div>
      <p className="font-display text-3xl font-bold tracking-tight tabular-nums">{value}</p>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {delta !== undefined ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold",
              up
                ? "bg-success/12 text-[#0f6b32] dark:text-[#9be3b6]"
                : "bg-danger/10 text-[#a51b1b] dark:text-[#f8a3a3]",
            )}
          >
            {up ? <TrendingUp className="size-3" aria-hidden /> : <TrendingDown className="size-3" aria-hidden />}
            <span className="sr-only">{up ? "Up" : "Down"}</span>
            {Math.abs(delta).toFixed(1)}%
          </span>
        ) : null}
        {hint ? <span className="text-muted-foreground">{hint}</span> : null}
        {placeholder ? <Badge variant="placeholder">[PLACEHOLDER]</Badge> : null}
      </div>
    </div>
  );
}

export { StatCard };
