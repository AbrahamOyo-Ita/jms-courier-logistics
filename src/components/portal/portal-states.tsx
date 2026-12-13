"use client";

import * as React from "react";
import { RotateCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingRegion, SkeletonCard, SkeletonList } from "@/components/ui/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

/** Default loading state for portal screens (used by each portal's loading.tsx). */
export function PortalLoading() {
  return (
    <LoadingRegion label="Loading page" className="flex flex-col gap-6">
      <Skeleton className="h-8 w-56" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
      <SkeletonList rows={4} />
    </LoadingRegion>
  );
}

/** Default error state for portal screens (used by each portal's error.tsx). */
export function PortalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => {
    // Sentry is wired in a later phase; keep the error visible in the console meanwhile.
    console.error(error);
  }, [error]);
  return (
    <EmptyState
      variant="500"
      title="Something went wrong on this screen"
      description={
        <>
          Your data is safe. Try again, and if it keeps happening contact support
          {error.digest ? (
            <>
              {" "}
              with reference <span className="font-mono">{error.digest}</span>
            </>
          ) : null}
          .
        </>
      }
      action={
        <Button onClick={reset}>
          <RotateCw aria-hidden /> Try again
        </Button>
      }
    />
  );
}
