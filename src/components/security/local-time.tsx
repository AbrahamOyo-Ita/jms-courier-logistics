"use client";

import * as React from "react";

/**
 * Renders a timestamp in the viewer's own time zone. The server pass prints a stable
 * UTC fallback; the browser replaces it after hydration.
 */
export function LocalTime({ iso, relative }: { iso: string | null | undefined; relative?: boolean }) {
  const [text, setText] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!iso) return;
    const d = new Date(iso);
    const abs = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(d);
    setText(relative ? `${relativeTime(d)} · ${abs}` : abs);
  }, [iso, relative]);
  if (!iso) return <span className="text-muted-foreground">Unknown</span>;
  return (
    <time dateTime={iso} title={iso}>
      {text ?? `${iso.slice(0, 16).replace("T", " ")} UTC`}
    </time>
  );
}

function relativeTime(d: Date): string {
  const secs = Math.round((d.getTime() - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const abs = Math.abs(secs);
  if (abs < 60) return "just now";
  if (abs < 3600) return rtf.format(Math.round(secs / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(secs / 3600), "hour");
  return rtf.format(Math.round(secs / 86400), "day");
}
