import * as React from "react";

import { EmptyStateIllustration } from "./illustrations";
import { LoadingRegion, SkeletonScreens } from "@/components/ui/skeletons";

/** Full-page branded loading indicator for route transitions and async workspaces. */
export function PageLoader({ label = "Loading your JMS workspace", className }: { label?: string; className?: string }) {
  return (
    <div className={className}>
      <LoadingRegion label={label} className="flex min-h-[45vh] flex-col items-center justify-center gap-3 text-center">
        <EmptyStateIllustration variant="page-loader" size={240} />
        <p className="font-display text-base font-semibold text-foreground">{label}</p>
        <p className="text-sm text-muted-foreground">This should only take a moment.</p>
      </LoadingRegion>
    </div>
  );
}

/** Small inline loader for buttons, small panels and background refreshes. */
export function InlineLoader({ label = "Loading" }: { label?: string }) {
  return (
    <span role="status" aria-label={label} className="inline-flex items-center gap-2">
      <EmptyStateIllustration variant="inline-loader" size={120} className="w-20" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Skeleton patterns shared by cards, lists, tables and detail pages. */
export function SkeletonLoadingShowcase() {
  return <SkeletonScreens />;
}
