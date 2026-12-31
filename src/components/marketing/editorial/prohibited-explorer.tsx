"use client";

import * as React from "react";
import { CircleCheck, CircleSlash, Search, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";
import { SEVERITY_META, type ProhibitedItem } from "@/lib/screening/prohibited-items";
import { screenDescription, screeningOutcome } from "@/lib/screening/screen";
import { filterProhibitedItems, type SeverityFilter } from "@/lib/screening/filter";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { SimpleTable } from "@/components/marketing/page/blocks";
import { useWords } from "@/components/marketing/words";

const EXAMPLES = ["Two power banks", "Hot glue gun", "Perfume gift set", "Fireworks", "Ankara fabric, 6 yards"];

function SeverityBadge({ severity }: { severity: ProhibitedItem["severity"] }) {
  return (
    <Badge variant={severity === "prohibited" ? "danger" : "warning"} className="text-xs">
      {SEVERITY_META[severity].label}
    </Badge>
  );
}

/** "Check an item" box: runs the same screening as the booking flow, in the browser. */
export function ItemChecker({ items }: { items: ProhibitedItem[] }) {
  const t = useWords();
  const id = React.useId();
  const [text, setText] = React.useState("");
  const deferred = React.useDeferredValue(text);
  const matches = React.useMemo(() => screenDescription(deferred, items), [deferred, items]);
  const outcome = screeningOutcome(matches);
  const empty = deferred.trim() === "";

  return (
    <div className="flex flex-col gap-5 rounded-3xl border border-slate-900/15 bg-white p-6 md:p-8">
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-input`} className="font-display text-xl font-bold text-slate-900">
          {t("Check an item")}
        </label>
        <p id={`${id}-hint`} className="text-slate-600">
          {t("Type what you plan to send, the way you would describe it at booking.")}
        </p>
      </div>
      <Input
        id={`${id}-input`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={300}
        placeholder={t("For example: 2 bottles of perfume and a power bank")}
        aria-describedby={`${id}-hint ${id}-result`}
        autoComplete="off"
      />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-slate-600">{t("Try:")}</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => setText(ex)}
            className="min-h-9 rounded-full border border-slate-100 bg-slate-50 px-3 text-sm text-slate-700 hover:border-blue-500/40 hover:bg-accent focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
          >
            {ex}
          </button>
        ))}
      </div>
      <div id={`${id}-result`} aria-live="polite" aria-atomic="true">
        {empty ? (
          <p className="rounded-2xl bg-slate-50 p-5 text-slate-600">{t("Your result will appear here as you type.")}</p>
        ) : outcome === "clear" ? (
          <div className="flex gap-3 rounded-2xl border border-success/30 bg-success/5 p-5">
            <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-[#0f6b32]" />
            <div className="flex flex-col gap-1">
              <p className="font-semibold text-slate-900">{t("No match on our list")}</p>
              <p className="text-slate-700">
                {t(
                  "This description does not match a prohibited or restricted item. Our team can still check the parcel at check-in, so describe the contents accurately.",
                )}
              </p>
            </div>
          </div>
        ) : (
          <div
            className={cn(
              "flex gap-3 rounded-2xl border p-5",
              outcome === "prohibited" ? "border-danger/30 bg-danger/5" : "border-warning/30 bg-gold-100",
            )}
          >
            {outcome === "prohibited" ? (
              <CircleSlash aria-hidden className="mt-0.5 size-5 shrink-0 text-[#a51b1b]" />
            ) : (
              <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-[#8a4b00]" />
            )}
            <div className="flex min-w-0 flex-col gap-3">
              <div>
                <p className="font-semibold text-slate-900">{SEVERITY_META[outcome].outcome}</p>
                <p className="text-slate-700">{SEVERITY_META[outcome].description}</p>
              </div>
              <ul className="flex flex-col gap-2">
                {matches.map((m) => (
                  <li key={m.id} className="flex flex-col gap-1 rounded-xl bg-white/70 p-3">
                    <span className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
                      <SeverityBadge severity={m.severity} />
                      {m.category}
                    </span>
                    <span className="text-sm text-slate-600">
                      {t("Matched:")} {m.keywords.map((k) => `"${k}"`).join(", ")}. {m.note}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Searchable, filterable list of prohibited and restricted items. */
export function ProhibitedTable({ items }: { items: ProhibitedItem[] }) {
  const t = useWords();
  const id = React.useId();
  const [query, setQuery] = React.useState("");
  const [severity, setSeverity] = React.useState<SeverityFilter>("all");
  const rows = React.useMemo(() => filterProhibitedItems(items, { query, severity }), [items, query, severity]);
  const filters: { value: SeverityFilter; label: string }[] = [
    { value: "all", label: "All" },
    { value: "prohibited", label: SEVERITY_META.prohibited.label },
    { value: "restricted", label: SEVERITY_META.restricted.label },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-md">
          <label htmlFor={`${id}-search`} className="sr-only">
            {t("Search the list")}
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
          />
          <Input
            id={`${id}-search`}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Search, for example batteries or perfume")}
            className="pl-10"
            autoComplete="off"
          />
        </div>
        <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={severity === f.value}
              onClick={() => setSeverity(f.value)}
              className={cn(
                "min-h-11 rounded-full border px-4 text-sm font-medium focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none",
                severity === f.value
                  ? "border-blue-700 bg-blue-700 text-white"
                  : "border-slate-100 bg-white text-slate-700 hover:border-blue-500/40",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
      <p aria-live="polite" className="text-sm text-slate-600">
        {rows.length === 1 ? "1 category" : `${rows.length} categories`} shown
      </p>
      {rows.length ? (
        <SimpleTable
          caption={t("Prohibited and restricted items")}
          columns={["Category", "Status", "Examples", "What it means"]}
          rows={rows.map((r) => ({
            key: r.id,
            cells: [
              r.category,
              <SeverityBadge key="s" severity={r.severity} />,
              <ul key="i" className="flex flex-col gap-1">
                {r.items.map((it) => (
                  <li key={it}>{it}</li>
                ))}
              </ul>,
              r.note,
            ],
          }))}
        />
      ) : (
        <div className="rounded-3xl border border-dashed border-slate-400/60 bg-white p-8 text-center text-slate-600">
          <p className="font-semibold text-slate-900">No categories match &ldquo;{query}&rdquo;.</p>
          <p className="mt-1">{t("Try another word, or use the checker above to test a full description.")}</p>
        </div>
      )}
    </div>
  );
}
