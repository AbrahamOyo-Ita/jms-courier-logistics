"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, Search, X } from "lucide-react";

import { filterFaqs } from "@/lib/help/faq-groups";
import { Input } from "@/components/ui/input";
import { RichText } from "./rich-text";
import { useWords } from "@/components/marketing/words";

export type FaqBrowserGroup = {
  key: string;
  label: string;
  helpHref: string;
  faqs: { id: string; anchor: string; question: string; answer: string; category: string }[];
};

/**
 * /faq: a search filter over grouped accordions. Each group is its own section. Native
 * <details>, so every answer is readable without JavaScript; the filter only hides rows.
 * Opening /faq#faq-<id> expands and scrolls to that question.
 */
export function FaqBrowser({ groups }: { groups: FaqBrowserGroup[] }) {
  const t = useWords();
  const [query, setQuery] = React.useState("");
  const deferred = React.useDeferredValue(query);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const filtered = React.useMemo(
    () => groups.map((g) => ({ ...g, faqs: filterFaqs(g.faqs, deferred) })).filter((g) => g.faqs.length > 0),
    [groups, deferred],
  );
  const total = groups.reduce((n, g) => n + g.faqs.length, 0);
  const shown = filtered.reduce((n, g) => n + g.faqs.length, 0);
  const searching = deferred.trim().length > 0;

  React.useEffect(() => {
    function openFromHash() {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      const el = document.getElementById(id);
      if (el instanceof HTMLDetailsElement) {
        el.open = true;
        el.scrollIntoView({ block: "start" });
        el.querySelector("summary")?.focus({ preventScroll: true });
      }
    }
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);

  return (
    <>
      <section id="faq-search" aria-labelledby="faq-search-heading" className="py-12 md:py-16">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-5 md:px-10">
          <h2 id="faq-search-heading" className="font-display text-2xl font-bold text-slate-900 md:text-3xl">
            {t("Search")} {total} answers
          </h2>
          <form role="search" aria-label="FAQ" onSubmit={(e) => e.preventDefault()} className="relative max-w-2xl">
            <label htmlFor="faq-filter" className="sr-only">
              {t("Filter questions")}
            </label>
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-600"
            />
            <Input
              ref={inputRef}
              id="faq-filter"
              type="search"
              autoComplete="off"
              enterKeyHint="search"
              placeholder={t("Type a word, like customs, wallet or rider")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-14 rounded-full bg-white pr-12 pl-12 text-base md:text-base [&::-webkit-search-cancel-button]:hidden"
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
                <span className="sr-only">{t("Clear filter")}</span>
              </button>
            ) : null}
          </form>
          <p role="status" aria-live="polite" className="text-sm text-slate-600">
            {searching ? `Showing ${shown} of ${total} questions.` : `${total} questions in ${groups.length} topics.`}
          </p>
          <nav aria-label="FAQ topics">
            <ul className="flex flex-wrap gap-2">
              {filtered.map((g) => (
                <li key={g.key}>
                  <a
                    href={`#faq-group-${g.key}`}
                    className="inline-flex min-h-10 items-center gap-2 rounded-full border border-slate-100 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:border-blue-500/40 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
                  >
                    {g.label}
                    <span className="rounded-full bg-slate-100 px-2 text-xs text-slate-600">{g.faqs.length}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>

      {filtered.length === 0 ? (
        <section aria-labelledby="faq-empty-heading" className="pb-12">
          <div className="mx-auto w-full max-w-[1440px] px-5 md:px-10">
            <div className="flex flex-col items-start gap-2 rounded-3xl border border-dashed border-slate-400/60 bg-white p-8">
              <h2 id="faq-empty-heading" className="font-display text-xl font-bold text-slate-900">
                No questions match &ldquo;{deferred}&rdquo;.
              </h2>
              <p className="text-slate-600">
                {t("Try a different word, search the")}{" "}
                <Link
                  href="/support"
                  className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
                >
                  {t("help centre")}
                </Link>
                , or{" "}
                <Link
                  href="/contact"
                  className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
                >
                  {t("contact support")}
                </Link>
                .
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {filtered.map((g) => (
        <section
          key={g.key}
          id={`faq-group-${g.key}`}
          aria-labelledby={`faq-group-${g.key}-heading`}
          className="scroll-mt-24 py-8 md:py-10"
        >
          <div className="mx-auto grid w-full max-w-[1440px] grid-cols-[minmax(0,1fr)] gap-6 px-5 md:px-10 lg:grid-cols-[minmax(0,320px)_1fr] lg:gap-16">
            <div className="flex flex-col gap-3">
              <h2
                id={`faq-group-${g.key}-heading`}
                className="font-display text-2xl font-bold tracking-tight text-slate-900 md:text-3xl"
              >
                {g.label}
              </h2>
              <Link
                href={g.helpHref}
                className="w-fit text-sm font-medium text-blue-700 underline underline-offset-4 dark:text-highlight"
              >
                {t("Related help articles")}
              </Link>
            </div>
            <div className="flex flex-col divide-y divide-slate-100 rounded-2xl border border-slate-900/15 bg-white px-5 md:px-8">
              {g.faqs.map((f) => (
                <details key={f.id} id={f.anchor} className="group scroll-mt-28">
                  <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 rounded-2xl py-5 font-display text-lg font-semibold text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-blue-500 [&::-webkit-details-marker]:hidden">
                    {f.question}
                    <ChevronDown
                      aria-hidden
                      className="size-5 shrink-0 text-slate-600 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
                    />
                  </summary>
                  <p className="pb-5 text-base leading-relaxed text-slate-600">
                    <RichText text={f.answer} />
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      ))}
    </>
  );
}
