import * as React from "react";

import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

/** Wrap loading regions so assistive tech hears one "Loading" instead of silence. */
function LoadingRegion({
  label = "Loading",
  children,
  className,
}: {
  label?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">{label}…</span>
      <div aria-hidden>{children}</div>
    </div>
  );
}

function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-4 rounded-2xl border bg-card p-5", className)}>
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-3 w-2/3" />
    </div>
  );
}

function SkeletonGrid({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {Array.from({ length: count }, (_, i) => <SkeletonCard key={i} />)}
    </div>
  );
}

function SkeletonList({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("flex flex-col divide-y rounded-2xl border bg-card", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 p-4">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function SkeletonTable({ rows = 6, cols = 5, className }: { rows?: number; cols?: number; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border bg-card", className)}>
      <div className="flex gap-4 border-b bg-muted/50 p-4">
        {Array.from({ length: cols }, (_, i) => <Skeleton key={i} className="h-3.5 flex-1" />)}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex gap-4 border-b p-4 last:border-0">
          {Array.from({ length: cols }, (_, c) => <Skeleton key={c} className="h-3.5 flex-1" />)}
        </div>
      ))}
    </div>
  );
}

function SkeletonTimeline({ steps = 4 }: { steps?: number }) {
  return (
    <div className="flex flex-col gap-6">
      {Array.from({ length: steps }, (_, i) => (
        <div key={i} className="flex gap-4">
          <Skeleton className="size-6 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-5 w-28 rounded-full" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

function SkeletonDetail({ className }: { className?: string }) {
  return (
    <div className={cn("grid gap-6 rounded-2xl border bg-card p-5 md:grid-cols-[1.2fr_.8fr]", className)}>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
      <div className="flex flex-col gap-3 rounded-xl bg-muted/40 p-4">
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
      </div>
    </div>
  );
}

function SkeletonScreens() {
  return (
    <LoadingRegion label="Loading sample layouts" className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <SkeletonCard />
        <SkeletonList rows={3} />
      </div>
      <SkeletonTable rows={3} cols={4} />
      <SkeletonDetail />
    </LoadingRegion>
  );
}

export { LoadingRegion, SkeletonCard, SkeletonGrid, SkeletonList, SkeletonTable, SkeletonTimeline, SkeletonDetail, SkeletonScreens };
