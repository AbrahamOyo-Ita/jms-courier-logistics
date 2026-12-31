"use client";

import * as React from "react";
import Link from "next/link";
import { Search } from "lucide-react";

import { formatMoney } from "@/lib/pricing/engine";

export type RoutePrice = {
  id: string;
  from: string;
  to: string;
  tier: string;
  /** Price of the sample box in minor units, or null while the route has no published rate. */
  total: number | null;
  currency: "NGN" | "GHS";
};

const PAGE = 24;

/** Every route with what the sample box costs on it now. A row opens the route's rates. */
export function RoutePrices({ rows, canEdit }: { rows: RoutePrice[]; canEdit: boolean }) {
  const [q, setQ] = React.useState("");
  const [count, setCount] = React.useState(PAGE);
  const words = q
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w && w !== "to");
  const found = rows.filter((r) => {
    const text = `${r.from} ${r.to} ${r.tier}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
  return (
    <div className="overflow-hidden rounded-[24px] border bg-card">
      <label className="relative block border-b">
        <span className="sr-only">Find a route</span>
        <Search aria-hidden className="absolute top-1/2 left-5 size-5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setCount(PAGE);
          }}
          placeholder="Find a route, for example Lagos Abuja"
          className="h-14 w-full bg-transparent pr-5 pl-13 text-base outline-none focus-visible:bg-muted"
        />
      </label>
      <ul>
        {found.slice(0, count).map((r) => {
          const inside = (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">
                  {r.from === r.to ? `Within ${r.from}` : `${r.from} to ${r.to}`}
                </span>
                <span className="block text-xs text-muted-foreground">{r.tier}</span>
              </span>
              <span className="font-display text-base font-bold tabular-nums">
                {r.total === null ? (
                  <span className="font-sans text-sm font-normal text-amber-800 dark:text-gold-400">No price yet</span>
                ) : (
                  formatMoney(r.total, r.currency)
                )}
              </span>
              {canEdit && <span className="text-sm font-semibold text-blue-700 dark:text-highlight">Change</span>}
            </>
          );
          return (
            <li key={r.id} className="border-b last:border-b-0">
              {canEdit ? (
                <Link
                  href={`/admin/routes/${r.id}#price`}
                  className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-muted"
                >
                  {inside}
                </Link>
              ) : (
                <div className="flex items-center gap-4 px-5 py-3.5">{inside}</div>
              )}
            </li>
          );
        })}
        {!found.length && (
          <li className="p-6 text-sm text-muted-foreground">
            {rows.length ? `No route matches “${q}”.` : "No routes yet. Add them under Routes & rates."}
          </li>
        )}
      </ul>
      {found.length > count && (
        <button
          type="button"
          onClick={() => setCount((n) => n + PAGE)}
          className="h-12 w-full border-t text-sm font-semibold text-blue-700 hover:bg-muted dark:text-highlight"
        >
          Show more ({found.length - count} left)
        </button>
      )}
    </div>
  );
}
