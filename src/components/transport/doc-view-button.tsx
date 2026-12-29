"use client";

import * as React from "react";
import { ExternalLink, Loader2 } from "lucide-react";

import { transportDocumentUrl } from "@/server/actions/transport-admin";

/** Opens a private document through a short-lived signed URL. */
export function DocViewButton({ id }: { id: string }) {
  const [pending, start] = React.useTransition();
  const [error, setError] = React.useState(false);
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-highlight hover:underline"
      onClick={() =>
        start(async () => {
          const url = await transportDocumentUrl(id);
          setError(!url);
          if (url) window.open(url, "_blank", "noopener,noreferrer");
        })
      }
    >
      {pending ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
      ) : (
        <ExternalLink className="size-3.5" aria-hidden />
      )}
      {error ? "Unavailable" : "View"}
    </button>
  );
}
