import * as React from "react";

import { cn } from "@/lib/utils";

/** CSS phone mockup (no device imagery to license). Content is real UI, scaled down. */
export function PhoneFrame({
  children,
  className,
  label,
}: {
  children: React.ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <div
      role={label ? "img" : undefined}
      aria-label={label}
      className={cn(
        "relative mx-auto w-[300px] rounded-[48px] bg-navy-950 p-3 shadow-[0_40px_80px_-30px_rgba(6,18,46,0.55)] ring-1 ring-white/10",
        className,
      )}
    >
      <div className="relative h-[600px] overflow-hidden rounded-[38px] bg-slate-50">
        <div
          aria-hidden
          className="absolute top-2.5 left-1/2 z-20 h-6 w-24 -translate-x-1/2 rounded-full bg-navy-950"
        />
        {children}
      </div>
    </div>
  );
}
