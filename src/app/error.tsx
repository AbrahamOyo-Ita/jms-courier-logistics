"use client";

import * as React from "react";
import Link from "next/link";
import { RotateCw, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { reportError } from "@/lib/observability/report";

/**
 * Error screen for pages without their own boundary (marketing pages, invite links).
 * Portals and auth pages have dedicated ones; global-error.tsx covers the root layout.
 */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => {
    reportError(error);
  }, [error]);
  return (
    <main id="main" className="grid min-h-svh place-items-center bg-slate-50 p-3">
      <section className="flex w-full max-w-lg flex-col items-center gap-5 rounded-4xl bg-card px-6 py-12 text-center shadow-soft">
        <span className="grid size-16 place-items-center rounded-full bg-accent text-blue-700">
          <TriangleAlert className="size-7" aria-hidden />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="text-title font-bold">This page didn&apos;t load</h1>
          <p className="text-muted-foreground">
            Something went wrong on our side. Your shipments and account are safe. Please try again.
            {error.digest ? (
              <>
                {" "}
                If it keeps happening, contact support with reference <span className="font-mono">{error.digest}</span>.
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={reset}>
            <RotateCw aria-hidden /> Try again
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Go home</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/track">Track a parcel</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
