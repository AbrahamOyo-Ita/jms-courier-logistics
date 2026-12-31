import * as React from "react";

import { cn } from "@/lib/utils";

export type SectionTone = "light" | "white" | "dark" | "blue" | "gold";

/** Full-width colour fields. White and gold text pairs were checked for WCAG AA. */
export const FIELD: Record<SectionTone, string> = {
  light: "bg-slate-50",
  white: "bg-white",
  dark: "bg-navy-950 text-white",
  blue: "bg-blue-700 text-white",
  gold: "bg-gold-500 text-navy-950",
};

/** Marketing section: a full-width colour field with straight edges. */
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
  tone?: SectionTone;
  className?: string;
  innerClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      data-field={tone}
      // A dialog can mark the page `aria-hidden` while this part still sleeps (WhenNear).
      suppressHydrationWarning
      className={cn("relative py-16 md:py-24", FIELD[tone], className)}
    >
      <div className={cn("mx-auto w-full max-w-[1560px] px-5 md:px-10 lg:px-14", innerClassName)}>{children}</div>
    </section>
  );
}
