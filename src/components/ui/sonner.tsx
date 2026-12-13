"use client";

import { CircleCheck, Info, Loader2, OctagonX, TriangleAlert } from "lucide-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

/**
 * Toast host. Theme follows the `.dark` class (portals only), so it is passed in
 * rather than read from a theme library. Mobile toasts sit above the bottom tab bar.
 */
function Toaster({ dark = false, ...props }: ToasterProps & { dark?: boolean }) {
  return (
    <Sonner
      theme={dark ? "dark" : "light"}
      position="top-center"
      offset={{ top: "calc(var(--safe-top) + 12px)" }}
      mobileOffset={{ top: "calc(var(--safe-top) + 8px)" }}
      className="toaster group"
      icons={{
        success: <CircleCheck className="size-4 text-success" />,
        info: <Info className="size-4 text-blue-500" />,
        warning: <TriangleAlert className="size-4 text-warning" />,
        error: <OctagonX className="size-4 text-danger" />,
        loading: <Loader2 className="size-4 animate-spin" />,
      }}
      toastOptions={{
        classNames: {
          toast: "!rounded-2xl !border-border !bg-popover !text-popover-foreground !shadow-lift !font-sans",
          description: "!text-muted-foreground",
          actionButton: "!rounded-full !bg-primary !text-primary-foreground !font-medium",
        },
      }}
      {...props}
    />
  );
}

export { Toaster };
