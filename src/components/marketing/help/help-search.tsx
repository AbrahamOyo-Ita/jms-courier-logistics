"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, FileText, HelpCircle, Search, X } from "lucide-react";

import { searchHelp, type HelpSearchEntry } from "@/lib/help/search";
import { Input } from "@/components/ui/input";
import { useWords } from "@/components/marketing/words";

/**
 * Help-centre search (hero). The index (articles and FAQs) is built on the server; this
 * filters and ranks it as you type. Results are plain links, so keyboard and screen
 * reader users get a normal list, and the count is announced politely.
 */
export function HelpSearch({ index, suggestions = [] }: { index: HelpSearchEntry[]; suggestions?: string[] }) {
  const t = useWords();
  const [query, setQuery] = React.useState("");
  const deferred = React.useDeferredValue(query);
  const results = React.useMemo(() => searchHelp(index, deferred, 8), [index, deferred]);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const searching = deferred.trim().length > 0;

  return (
    <div className="flex w-full max-w-2xl flex-col gap-3">
      <form role="search" aria-label="Help centre" onSubmit={(e) => e.preventDefault()} className="relative">
        <label htmlFor="help-search" className="sr-only">
          {t("Search help articles and FAQs")}
        </label>
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-600"
        />
        <Input
          ref={inputRef}
          id="help-search"
          type="search"
          autoComplete="off"
          enterKeyHint="search"
          placeholder={t("Search: tracking ID, volumetric weight, customs…")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-controls="help-search-results"
          className="h-14 rounded-full border-white/40 bg-white pr-12 pl-12 text-base text-slate-900 shadow-soft md:text-base [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="absolute top-1/2 right-2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-slate-600 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
          >
            <X aria-hidden className="size-5" />
            <span className="sr-only">{t("Clear search")}</span>
          </button>
        ) : null}
      </form>

      {suggestions.length && !searching ? (
        <div className="flex flex-wrap items-center gap-2 text-sm text-white/80">
          <span>{t("Popular:")}</span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setQuery(s);
                inputRef.current?.focus();
              }}
              className="min-h-9 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-white backdrop-blur-sm hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
            >
              {s}
            </button>
          ))}
        </div>
      ) : null}

      <p role="status" aria-live="polite" className="sr-only">
        {searching ? `${results.length} result${results.length === 1 ? "" : "s"} for ${deferred}` : ""}
      </p>

      <div id="help-search-results">
        {searching ? (
          results.length ? (
            <ul className="flex max-h-[min(60svh,440px)] flex-col gap-1 overflow-y-auto rounded-2xl bg-white p-2 text-slate-900 shadow-soft">
              {results.map((r) => {
                const Icon = r.kind === "article" ? FileText : HelpCircle;
                return (
                  <li key={r.href}>
                    <Link
                      href={r.href}
                      className="group flex gap-3 rounded-2xl p-3 outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-blue-700" />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="font-semibold">{r.title}</span>
                        <span className="line-clamp-2 text-sm text-slate-600">{r.excerpt}</span>
                        <span className="text-sm font-semibold text-blue-700">
                          {r.kind === "article" ? t("Article") : t("FAQ")} · {r.category}
                        </span>
                      </span>
                      <ArrowUpRight
                        aria-hidden
                        className="mt-0.5 size-4 shrink-0 text-slate-400 group-hover:text-blue-700"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="rounded-2xl bg-white p-5 text-slate-700 shadow-soft">
              <p className="font-semibold text-slate-900">No matches for &ldquo;{deferred}&rdquo;.</p>
              <p className="mt-1 text-sm">
                {t("Try fewer or different words, browse the categories below, or")}{" "}
                <Link
                  href="/contact"
                  className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
                >
                  {t("contact support")}
                </Link>
                .
              </p>
            </div>
          )
        ) : null}
      </div>
    </div>
  );
}
