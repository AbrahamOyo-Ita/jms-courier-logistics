"use client";

import * as React from "react";
import { ArrowRight, Search } from "lucide-react";

export type RouteListItem = {
  key: string;
  origin: string;
  destination: string;
  international: boolean;
  tiers: string[];
};

/** Searchable list of active routes beside the coverage map. */
export function RouteList({ routes }: { routes: RouteListItem[] }) {
  const id = React.useId();
  const [q, setQ] = React.useState("");
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? routes.filter((r) => `${r.origin} ${r.destination} ${r.tiers.join(" ")}`.toLowerCase().includes(needle))
    : routes;
  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <label htmlFor={id} className="sr-only">
        Search routes
      </label>
      <div className="flex h-12 items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/30">
        <Search aria-hidden className="size-4 text-slate-600" />
        <input
          id={id}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search a city, e.g. Accra"
          className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-slate-600"
        />
      </div>
      <p aria-live="polite" className="text-sm text-slate-600">
        {shown.length} active {shown.length === 1 ? "route" : "routes"}
        {needle ? ` matching “${q.trim()}”` : ""}
      </p>
      <ul
        className="-mr-2 flex max-h-[420px] flex-col divide-y divide-slate-100 overflow-y-auto pr-2"
        tabIndex={0}
        aria-label="Active routes"
      >
        {shown.map((r) => (
          <li key={r.key} className="flex items-center justify-between gap-3 py-3">
            <span className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-900">
              {r.origin}
              <ArrowRight aria-label="to" className="size-3.5 text-slate-600" />
              {r.destination}
              {r.international ? (
                <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-semibold text-[#7a4300]">
                  International
                </span>
              ) : null}
            </span>
            <span className="shrink-0 text-right text-xs text-slate-600">{r.tiers.join(" · ")}</span>
          </li>
        ))}
        {shown.length === 0 ? (
          <li className="py-6 text-sm text-slate-600">
            No active route matches. Use “Don&apos;t see your city?” in the quote form and we&apos;ll tell you when it
            opens.
          </li>
        ) : null}
      </ul>
    </div>
  );
}
