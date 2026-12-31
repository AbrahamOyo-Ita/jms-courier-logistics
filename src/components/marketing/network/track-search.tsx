"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, PackageSearch } from "lucide-react";

import { cn } from "@/lib/utils";
import { normaliseTrackingId } from "@/lib/tracking/tracking-id";
import { Button } from "@/components/ui/button";
import { useWords } from "@/components/marketing/words";

/** Same key as the home page tracker, so recent IDs follow the customer around the site. */
const RECENT_KEY = "jms.recentTracking";
const INVALID = "That doesn't look like a JMS tracking ID. It should look like JMS-NG-NG-000431.";

function readRecent(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(raw)
      ? raw.filter((v): v is string => typeof v === "string" && !!normaliseTrackingId(v)).slice(0, 5)
      : [];
  } catch {
    return [];
  }
}

/**
 * Large tracking input for /track. Validates and normalises the ID on the client, then
 * opens /track/<ID>. A `?id=` query (from SMS links or old bookmarks) is forwarded the
 * same way, so the page itself can stay static.
 */
export function TrackSearch({ defaultValue = "", autoFocus = false }: { defaultValue?: string; autoFocus?: boolean }) {
  const t = useWords();
  const router = useRouter();
  const params = useSearchParams();
  const id = React.useId();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [value, setValue] = React.useState(defaultValue);
  const [error, setError] = React.useState<string | null>(null);
  const [recent, setRecent] = React.useState<string[]>([]);
  const [pending, start] = React.useTransition();

  const track = React.useCallback(
    (tid: string, replace = false) => {
      const next = [tid, ...readRecent().filter((r) => r !== tid)].slice(0, 5);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // Private mode: tracking still works without history.
      }
      start(() => (replace ? router.replace(`/track/${tid}`) : router.push(`/track/${tid}`)));
    },
    [router],
  );

  React.useEffect(() => {
    setRecent(readRecent());
  }, []);

  const queryId = params.get("id") ?? params.get("trackingId");
  React.useEffect(() => {
    if (!queryId) return;
    const tid = normaliseTrackingId(queryId);
    setValue(queryId);
    if (tid) track(tid, true);
    else setError(INVALID);
  }, [queryId, track]);

  return (
    <div className="flex w-full max-w-3xl flex-col gap-4 rounded-2xl bg-white p-4 text-slate-900 shadow-lift md:p-5">
      <form
        noValidate
        role="search"
        aria-label="Track a parcel"
        className="flex flex-col gap-3 sm:flex-row sm:items-start"
        onSubmit={(e) => {
          e.preventDefault();
          const tid = normaliseTrackingId(value);
          if (!tid) {
            setError(value.trim() ? INVALID : "Enter your tracking ID, for example JMS-NG-NG-000431.");
            inputRef.current?.focus();
            return;
          }
          setError(null);
          setValue(tid);
          track(tid);
        }}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <label htmlFor={id} className="text-sm font-medium">
            {t("Tracking ID")}
          </label>
          <input
            ref={inputRef}
            id={id}
            name="trackingId"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
            autoComplete="off"
            autoCapitalize="characters"
            autoFocus={autoFocus}
            spellCheck={false}
            inputMode="text"
            placeholder="JMS-NG-NG-000431"
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}-hint`}
            className="h-16 w-full min-w-0 rounded-2xl border border-input bg-slate-50 px-4 font-mono text-lg tracking-wide uppercase outline-none placeholder:text-slate-400 placeholder:normal-case hover:border-slate-400 focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/15 aria-invalid:border-danger md:text-xl"
          />
          <p
            id={`${id}-hint`}
            aria-live="polite"
            className={cn("text-sm", error ? "font-medium text-[#a51b1b]" : "text-slate-600")}
          >
            {error ?? t("Find it on your receipt, booking email or SMS. Dashes and capitals are optional.")}
          </p>
        </div>
        <Button type="submit" size="lg" loading={pending} className="h-16 px-8 sm:mt-[26px]">
          <PackageSearch aria-hidden />
          {t("Track")}
        </Button>
      </form>
      {recent.length > 0 ? (
        <div className="flex flex-col gap-2 border-t border-slate-100 pt-3">
          <p className="text-sm font-medium text-slate-900">{t("Recently tracked on this device")}</p>
          <ul className="flex flex-wrap gap-2">
            {recent.map((r) => (
              <li key={r}>
                <button
                  type="button"
                  onClick={() => track(r)}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-100 bg-slate-50 px-4 font-mono text-sm text-slate-900 outline-none hover:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  {r}
                  <ArrowRight aria-hidden className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
