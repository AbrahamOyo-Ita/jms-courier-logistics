"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { pageArrived, PROGRESS_ID } from "@/lib/navigation/progress";

/** The line across the top while a page is on its way. Needs a Suspense boundary around it. */
export function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  // Either one changing means the new page is on the screen.
  React.useEffect(pageArrived, [pathname, search]);
  return <div id={PROGRESS_ID} aria-hidden className="nav-progress" />;
}
