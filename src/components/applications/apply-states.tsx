"use client";

import * as React from "react";

import { reportError } from "@/lib/observability/report";
import Link from "next/link";
import { RotateCw } from "lucide-react";

import { brand } from "@/lib/config/brand";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadingRegion } from "@/components/ui/skeletons";

/** Loading state for the application pages: header band plus wizard skeleton. */
export function ApplyLoading() {
  return (
    <LoadingRegion label="Loading your application">
      <div className="bg-navy-900 px-5 pt-28 pb-10 md:pt-36 md:pb-14">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-4 md:px-3">
          <Skeleton className="h-4 w-48 bg-white/15" />
          <Skeleton className="h-12 w-72 max-w-full bg-white/15" />
          <Skeleton className="h-5 w-96 max-w-full bg-white/10" />
        </div>
      </div>
      <div className="mx-auto grid max-w-[1200px] gap-6 px-5 py-10 md:px-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <Skeleton className="hidden h-96 rounded-[24px] lg:block" />
        <div className="flex flex-col gap-4 rounded-[24px] border bg-card p-6">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-64 max-w-full" />
          <Skeleton className="h-4 w-80 max-w-full" />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
            <Skeleton className="h-20 sm:col-span-2" />
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}

/** Error state for the application pages. Nothing saved is lost by retrying. */
export function ApplyError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => {
    reportError(error);
  }, [error]);
  return (
    <main id="main">
      <div aria-hidden className="h-28 bg-navy-900 md:h-36" />
      <div className="mx-auto max-w-[720px] px-5 py-12">
        <EmptyState
          tone="error"
          title="We couldn't load your application"
          description={
            <>
              Everything you&apos;ve saved is safe. Try again, or contact us at{" "}
              <a className="font-medium text-highlight" href={`mailto:${brand.contact.email}`}>
                {brand.contact.email}
              </a>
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
            <>
              <Button onClick={reset}>
                <RotateCw aria-hidden /> Try again
              </Button>
              <Button asChild variant="outline">
                <Link href="/partners">Back to partners</Link>
              </Button>
            </>
          }
        />
      </div>
    </main>
  );
}
