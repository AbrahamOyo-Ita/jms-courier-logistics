import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Slot } from "radix-ui";
import { PlaceholderSlot } from "@/components/marketing/placeholder-values";

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a&]:hover:bg-primary/90",
        secondary: "bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/90",
        destructive:
          "bg-destructive text-white focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:focus-visible:ring-destructive/40 [a&]:hover:bg-destructive/90",
        outline: "border-border text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        ghost: "[a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        link: "text-primary underline-offset-4 [a&]:hover:underline",
        gold: "bg-gold-400 text-navy-950",
        success: "bg-success/12 text-[#0f6b32] dark:text-[#5fd38a]",
        warning: "bg-warning/12 text-[#8a4b00] dark:text-[#f5b453]",
        danger: "bg-danger/10 text-[#a51b1b] dark:text-[#f58a8a]",
        info: "bg-accent text-accent-foreground",
        /** Visibly marks content that must be replaced with real client data (A5 rule 12). */
        placeholder:
          "h-auto max-w-full shrink border-dashed border-warning bg-gold-100 py-0.5 font-mono text-[10px] tracking-wide whitespace-normal text-[#7a4300] uppercase",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span";
  const badge = (
    <Comp data-slot="badge" data-variant={variant} className={cn(badgeVariants({ variant }), className)} {...props} />
  );
  // A placeholder tag whose real value JMS has confirmed shows that value instead.
  if (variant === "placeholder" && !asChild && typeof props.children === "string" && props.children.startsWith("[PLACEHOLDER"))
    return <PlaceholderSlot token={props.children} fallback={badge} />;
  return badge;
}

export { Badge, badgeVariants };
