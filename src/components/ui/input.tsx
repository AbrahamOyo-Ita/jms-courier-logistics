import * as React from "react";

import { cn } from "@/lib/utils";
import { NumberInput } from "@/components/ui/number-input";

/** Field's render props carry `invalid`; it is consumed here, never written to the DOM. */
function Input({ className, type, invalid, ...props }: React.ComponentProps<"input"> & { invalid?: boolean }) {
  const Control = type === "number" ? NumberInput : "input";
  return (
    <Control
      type={type}
      data-slot="input"
      aria-invalid={invalid || props["aria-invalid"] || undefined}
      className={cn(
        "h-12 w-full min-w-0 rounded-xl border border-input bg-card px-3.5 py-1 text-base transition-[border-color,box-shadow] outline-none selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground hover:border-slate-400 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground md:text-[15px] dark:bg-input/30",
        "focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/15",
        "aria-invalid:border-danger aria-invalid:ring-danger/15",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
