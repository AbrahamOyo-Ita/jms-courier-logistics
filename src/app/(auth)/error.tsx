"use client";

import * as React from "react";

import { reportError } from "@/lib/observability/report";
import Link from "next/link";
import { RefreshCw, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AuthCard } from "@/components/auth/auth-card";

export default function AuthError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => {
    reportError(error);
  }, [error]);
  return (
    <AuthCard
      icon={<TriangleAlert />}
      title="Something went wrong"
      description="This page didn't load properly. Your account is safe. Please try again, or come back in a moment."
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button size="lg" onClick={reset} className="sm:flex-1">
          <RefreshCw aria-hidden />
          Try again
        </Button>
        <Button size="lg" variant="outline" asChild className="sm:flex-1">
          <Link href="/support">Get help</Link>
        </Button>
      </div>
      {error.digest ? (
        <p className="text-xs text-slate-600">
          Reference: <span className="font-mono">{error.digest}</span>
        </p>
      ) : null}
    </AuthCard>
  );
}
