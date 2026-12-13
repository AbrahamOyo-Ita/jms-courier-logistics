import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const eyebrowVariants = cva(
  "inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1 text-[11px] leading-none font-semibold tracking-[0.14em] uppercase",
  {
    variants: {
      tone: {
        light: "border-border bg-card text-slate-600 dark:text-muted-foreground",
        dark: "border-white/30 text-white/90",
        gold: "border-gold-500/60 text-gold-400",
        brand: "border-blue-500/30 bg-accent text-blue-700 dark:text-accent-foreground",
      },
    },
    defaultVariants: { tone: "light" },
  },
);

function Eyebrow({
  className,
  tone,
  dot = true,
  children,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof eyebrowVariants> & { dot?: boolean }) {
  return (
    <span data-slot="eyebrow" className={cn(eyebrowVariants({ tone }), className)} {...props}>
      {dot ? <span aria-hidden className="size-1.5 rounded-full bg-current opacity-80" /> : null}
      {children}
    </span>
  );
}

export { Eyebrow, eyebrowVariants };
