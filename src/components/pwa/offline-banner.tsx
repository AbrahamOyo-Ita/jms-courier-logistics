"use client";

import * as React from "react";
import { CloudOff, Wifi } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/utils";
import { useOnlineStatus } from "@/hooks/use-online-status";

/**
 * Shown while offline; briefly confirms reconnection. Rider actions taken offline are
 * queued in IndexedDB and sync on reconnect (Phase 6); this banner tells users that.
 */
export function OfflineBanner({ className }: { className?: string }) {
  const online = useOnlineStatus();
  const [showBack, setShowBack] = React.useState(false);
  const wasOffline = React.useRef(false);

  React.useEffect(() => {
    if (!online) {
      wasOffline.current = true;
      return;
    }
    if (wasOffline.current) {
      wasOffline.current = false;
      setShowBack(true);
      const t = setTimeout(() => setShowBack(false), 3000);
      return () => clearTimeout(t);
    }
  }, [online]);

  const visible = !online || showBack;
  return (
    <div role="status" aria-live="polite" className={className}>
      <AnimatePresence initial={false}>
        {visible ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <p
              className={cn(
                "flex items-center justify-center gap-2 px-4 py-2 text-center text-sm font-medium",
                online ? "bg-[#0f6b32] text-white" : "bg-navy-900 text-white",
              )}
            >
              {online ? (
                <>
                  <Wifi className="size-4" aria-hidden /> Back online.
                </>
              ) : (
                <>
                  <CloudOff className="size-4" aria-hidden /> You&apos;re offline. Pages you opened before still work.
                </>
              )}
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
