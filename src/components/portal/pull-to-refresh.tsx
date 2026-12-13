"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";

import { EmptyStateIllustration } from "@/components/empty-states/illustrations";
import { cn } from "@/lib/utils";

const THRESHOLD = 72;
const MAX_PULL = 120;

/**
 * Pull-to-refresh for portal lists on touch devices. Only engages when the page is
 * scrolled to the top. Keyboard and mouse users get `onRefresh` via the list's own
 * refresh button; this is a touch convenience, not the only way to refresh.
 */
export function PullToRefresh({
  onRefresh,
  children,
  className,
}: {
  onRefresh: () => Promise<unknown>;
  children: React.ReactNode;
  className?: string;
}) {
  const [pull, setPull] = React.useState(0);
  const [refreshing, setRefreshing] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);
  const start = React.useRef<number | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    if (window.scrollY > 0 || refreshing) return;
    start.current = e.touches[0]?.clientY ?? null;
    setDragging(start.current !== null);
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (start.current === null) return;
    const dy = (e.touches[0]?.clientY ?? 0) - start.current;
    // Resistance curve so it feels native.
    setPull(dy > 0 ? Math.min(MAX_PULL, dy * 0.5) : 0);
  };
  const onTouchEnd = async () => {
    if (start.current === null) return;
    start.current = null;
    setDragging(false);
    if (pull >= THRESHOLD) {
      setRefreshing(true);
      setPull(THRESHOLD * 0.75);
      navigator.vibrate?.(10);
      try {
        await onRefresh();
      } finally {
        setRefreshing(false);
        setPull(0);
      }
    } else {
      setPull(0);
    }
  };

  return (
    <div
      className={cn("relative", className)}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <div
        aria-hidden={!refreshing}
        className="pointer-events-none absolute inset-x-0 top-0 flex justify-center"
        style={{ height: pull, opacity: Math.min(1, pull / THRESHOLD) }}
      >
        <span className="mt-2 grid size-16 place-items-center rounded-full border bg-card shadow-soft">
          {refreshing ? (
            <Loader2 className="size-4 animate-spin text-primary" />
          ) : (
            <EmptyStateIllustration variant="pull-to-refresh" size={120} className="w-14" />
          )}
        </span>
      </div>
      <div
        style={{
          transform: `translateY(${pull}px)`,
          transition: !dragging ? "transform 240ms cubic-bezier(.22,1,.36,1)" : "none",
        }}
      >
        {children}
      </div>
      <span className="sr-only" aria-live="polite">
        {refreshing ? "Refreshing" : ""}
      </span>
    </div>
  );
}
