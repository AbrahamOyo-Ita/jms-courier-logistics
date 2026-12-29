"use client";

import * as React from "react";
import type { HsCode } from "@/lib/customs/hs";

/**
 * HS code input with suggestions from the seeded table, based on what the item
 * description says (or the digits typed). Choosing a suggestion fills the field.
 */
export function HsCodeField({
  description,
  value,
  onChange,
  className,
  id,
}: {
  description: string;
  value: string;
  onChange: (code: string) => void;
  className?: string;
  id?: string;
}) {
  const [results, setResults] = React.useState<HsCode[]>([]);
  const query = /^[0-9.\s]{2,}$/.test(value) ? value : description;
  React.useEffect(() => {
    if (query.trim().length < 3) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/hs-codes?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : { results: [] }))
        .then((d: { results: HsCode[] }) => setResults(d.results))
        .catch(() => {});
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);
  const listId = `${id ?? "hs"}-suggestions`;
  const shown = results.filter((r) => r.code !== value).slice(0, 4);
  return (
    <div>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode="decimal"
        placeholder="e.g. 6109.10"
        aria-describedby={shown.length ? listId : undefined}
        className={className}
      />
      {shown.length ? (
        <div id={listId} className="mt-2 flex flex-wrap gap-1.5" aria-label="Suggested HS codes">
          {shown.map((r) => (
            <button
              key={r.code}
              type="button"
              onClick={() => onChange(r.code)}
              title={r.description}
              className="max-w-full truncate rounded-full border bg-background px-2.5 py-1 text-left text-[11px] hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/40"
            >
              <span className="font-mono font-semibold">{r.code}</span> {r.description}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
