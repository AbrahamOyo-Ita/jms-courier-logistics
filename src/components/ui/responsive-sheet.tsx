"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { useIsDesktop } from "@/hooks/use-media-query";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type ResponsiveSheetProps = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Desktop side. Mobile is always a bottom sheet. */
  desktopSide?: "right" | "left";
  className?: string;
};

/**
 * Bottom sheet on mobile (with a grab handle and safe-area padding), side sheet on desktop.
 */
function ResponsiveSheet({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  children,
  footer,
  desktopSide = "right",
  className,
}: ResponsiveSheetProps) {
  const desktop = useIsDesktop();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {trigger ? <SheetTrigger asChild>{trigger}</SheetTrigger> : null}
      <SheetContent
        side={desktop ? desktopSide : "bottom"}
        className={cn(
          desktop ? "w-full sm:max-w-md" : "max-h-[92svh] rounded-t-3xl border-t-0 pb-[max(1rem,var(--safe-bottom))]",
          className,
        )}
      >
        {!desktop ? <div aria-hidden className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-input" /> : null}
        <SheetHeader className={cn(!desktop && "pt-1")}>
          <SheetTitle className="font-display text-lg">{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4">{children}</div>
        {footer ? <SheetFooter>{footer}</SheetFooter> : null}
      </SheetContent>
    </Sheet>
  );
}

export { ResponsiveSheet };
