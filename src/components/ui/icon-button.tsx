import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "@/lib/utils";

const iconButtonVariants = cva(
  "inline-grid shrink-0 place-items-center rounded-full transition-[background-color,color,transform,opacity] duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 active:scale-95 disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-blue-800",
        gold: "bg-gold-500 text-navy-950 hover:bg-gold-400",
        white: "bg-white text-navy-950 shadow-soft hover:bg-slate-50",
        outline: "border border-input bg-card text-foreground hover:bg-accent",
        /** Round prev/next buttons on dark sections. */
        "outline-dark": "border border-white/25 text-white hover:bg-white hover:text-navy-950",
        ghost: "text-foreground hover:bg-accent",
        glass: "border border-white/25 bg-white/10 text-white backdrop-blur-md hover:bg-white/20",
      },
      size: {
        sm: "size-9",
        md: "size-11",
        lg: "size-14 [&_svg:not([class*='size-'])]:size-6",
      },
    },
    defaultVariants: { variant: "outline", size: "md" },
  },
);

type IconButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof iconButtonVariants> & {
    /** Required: icon-only buttons need an accessible name. */
    label: string;
    asChild?: boolean;
  };

function IconButton({ className, variant, size, label, asChild, children, ...props }: IconButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="icon-button"
      aria-label={label}
      title={label}
      className={cn(iconButtonVariants({ variant, size }), className)}
      {...(asChild ? {} : { type: "button" as const })}
      {...props}
    >
      {children}
    </Comp>
  );
}

export { IconButton, iconButtonVariants };
