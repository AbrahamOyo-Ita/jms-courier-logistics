import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const cardVariants = cva("flex flex-col gap-6 py-6 text-card-foreground", {
  variants: {
    variant: {
      /** White card with a thin border and soft shadow. */
      default: "rounded-2xl border bg-card shadow-soft",
      /** Flat, no shadow: for dense portal layouts. */
      flat: "rounded-2xl border bg-card",
      /** Muted grey surface. */
      muted: "rounded-2xl bg-muted",
      /** Dark navy surface (like the "Essential services" block). */
      dark: "rounded-3xl bg-navy-900 text-white [&_[data-slot=card-description]]:text-white/70",
      /** Large rounded marketing container. */
      section: "rounded-4xl bg-card px-0 py-10 shadow-soft md:py-14",
      /** Interactive: lifts on hover. Use with a link inside. */
      interactive:
        "rounded-2xl border bg-card shadow-soft transition-[box-shadow,transform] duration-300 ease-out-soft focus-within:shadow-lift hover:-translate-y-0.5 hover:shadow-lift",
    },
  },
  defaultVariants: { variant: "default" },
});

function Card({ className, variant, ...props }: React.ComponentProps<"div"> & VariantProps<typeof cardVariants>) {
  return (
    <div
      data-slot="card"
      data-variant={variant ?? "default"}
      className={cn(cardVariants({ variant }), className)}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6",
        className,
      )}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-title" className={cn("leading-none font-semibold", className)} {...props} />;
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-description" className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn("col-start-2 row-span-2 row-start-1 self-start justify-self-end", className)}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("px-6", className)} {...props} />;
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="card-footer" className={cn("flex items-center px-6 [.border-t]:pt-6", className)} {...props} />
  );
}

export { cardVariants, Card, CardHeader, CardFooter, CardTitle, CardAction, CardDescription, CardContent };
