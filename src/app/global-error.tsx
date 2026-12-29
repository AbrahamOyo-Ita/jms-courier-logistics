"use client";

import * as React from "react";

import { reportError } from "@/lib/observability/report";

/**
 * Last-resort boundary for errors in the root layout itself. It replaces the whole
 * document, so it can't rely on the app's fonts or providers: plain, self-contained markup.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => {
    reportError(error);
  }, [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#F4F6FA", color: "#111827" }}>
        <main style={{ minHeight: "100svh", display: "grid", placeItems: "center", padding: 16 }}>
          <div style={{ maxWidth: 480, background: "#fff", borderRadius: 24, padding: "40px 24px", textAlign: "center" }}>
            <h1 style={{ fontSize: 24, margin: "0 0 8px" }}>Something went wrong</h1>
            <p style={{ color: "#4A5670", margin: "0 0 24px" }}>
              JMS didn&apos;t load properly. Your account and shipments are safe. Please try again.
              {error.digest ? (
                <>
                  {" "}
                  Reference: <code>{error.digest}</code>
                </>
              ) : null}
            </p>
            <button
              type="button"
              onClick={reset}
              style={{ background: "#1B3FA0", color: "#fff", border: 0, borderRadius: 999, padding: "12px 24px", fontSize: 16, cursor: "pointer" }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
