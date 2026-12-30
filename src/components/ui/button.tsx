import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { ArrowUpRight, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-200 outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/40 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-invalid:ring-destructive/30 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        /** Primary brand blue. */
        primary: "bg-primary text-primary-foreground shadow-soft hover:bg-blue-800 dark:hover:bg-blue-500",
        /** Gold, for CTAs on dark (navy) surfaces. Navy text keeps AA contrast. */
        gold: "bg-gold-500 text-navy-950 shadow-soft hover:bg-gold-400",
        /** White pill, used with the circular arrow (see `arrow`). */
        white: "bg-white text-navy-950 shadow-soft hover:bg-slate-50",
        /** Translucent pill for photography backgrounds. */
        glass: "border border-white/25 bg-white/10 text-white backdrop-blur-md hover:bg-white/20",
        outline:
          "border border-input bg-card text-foreground hover:border-primary/50 hover:bg-accent hover:text-accent-foreground",
        ghost: "text-foreground hover:bg-accent hover:text-accent-foreground",
        destructive: "bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/30",
        link: "h-auto rounded-none px-0 text-highlight underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-9 px-4 text-sm",
        md: "h-11 px-5 text-sm",
        lg: "h-13 px-6 text-base",
        icon: "size-11",
        "icon-sm": "size-9",
        "icon-lg": "size-13",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

/** Circle colour per variant for the arrow badge. */
const arrowCircle: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary: "bg-white text-blue-700",
  gold: "bg-navy-950 text-gold-400",
  white: "bg-blue-700 text-white",
  glass: "bg-white text-navy-950",
  outline: "bg-primary text-primary-foreground",
  ghost: "bg-primary text-primary-foreground",
  destructive: "bg-white text-danger",
  link: "bg-transparent text-highlight",
};

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** Show the circular ↗ arrow on the right (the signature JMS pill). */
    arrow?: boolean;
    loading?: boolean;
  };

function Button({
  className,
  variant = "primary",
  size = "md",
  asChild = false,
  arrow = false,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const v = variant ?? "primary";

  const arrowBadge = arrow ? (
    <span
      aria-hidden
      className={cn(
        "ml-2 grid size-8 place-items-center rounded-full transition-transform duration-300 ease-out-soft group-hover/button:rotate-45",
        size === "lg" && "ml-4 size-10",
        size === "sm" && "size-7",
        arrowCircle[v],
      )}
    >
      <ArrowUpRight className="size-4" />
    </span>
  ) : null;

  const shared = {
    "data-slot": "button",
    "data-variant": v,
    className: cn(buttonVariants({ variant, size }), arrow && "pr-1.5", className),
    "aria-busy": loading || undefined,
  };

  if (asChild) {
    // Slottable must be a direct child of Slot so the arrow is merged *inside* the
    // child element (e.g. a <Link>) rather than replacing its props.
    return (
      <Slot.Root {...shared} {...props}>
        <Slot.Slottable>{children}</Slot.Slottable>
        {arrowBadge}
      </Slot.Root>
    );
  }

  return (
    <button {...shared} disabled={disabled || loading} {...props}>
      {loading ? <Loader2 className="animate-spin" aria-hidden /> : null}
      {children}
      {arrowBadge}
    </button>
  );
}

export { Button, buttonVariants, type ButtonProps };
