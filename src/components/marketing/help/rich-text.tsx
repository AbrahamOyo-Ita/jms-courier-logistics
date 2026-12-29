import * as React from "react";

import { Badge } from "@/components/ui/badge";

const TOKEN = /(\[PLACEHOLDER[^\]]*\])/g;

/**
 * Plain CMS text where any `[PLACEHOLDER: …]` token is shown as a visible placeholder
 * badge (A5 rule 12). Safe in server and client components.
 */
export function RichText({ text }: { text: string }) {
  const parts = text.split(TOKEN).filter(Boolean);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("[PLACEHOLDER") ? (
          <Badge key={i} variant="placeholder" className="align-middle">
            {p}
          </Badge>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        ),
      )}
    </>
  );
}

/** The answer text without placeholder tokens, for JSON-LD. */
export function stripPlaceholders(text: string): string {
  return text.replace(TOKEN, "").replace(/\s+/g, " ").trim();
}
