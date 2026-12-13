import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Marketing section wrapper. `light` sits on the page background; `dark` and `white`
 * are inset rounded containers (A3 visual language).
 */
export function Section({
  id,
  labelledBy,
  tone = "light",
  className,
  innerClassName,
  children,
}: {
  id?: string;
  labelledBy?: string;
  tone?: "light" | "white" | "dark";
  className?: string;
  innerClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        tone === "light" ? "py-16 md:py-24" : "mx-3 my-3 rounded-[28px] py-16 md:mx-4 md:my-4 md:py-24",
        tone === "dark" && "bg-navy-900 text-white",
        tone === "white" && "bg-white",
        className,
      )}
    >
      <div className={cn("mx-auto w-full max-w-[1440px] px-5 md:px-10", innerClassName)}>{children}</div>
    </section>
  );
}
