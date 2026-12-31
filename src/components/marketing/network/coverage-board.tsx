"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import type { LiveMapModel } from "@/lib/network/live-map-view";
import { pickRoute } from "@/components/marketing/home/pick-route";
import { LiveMap, type MapOffice } from "./live-map";
import { useWords } from "@/components/marketing/words";

/** The live map and the list of its connections. Choosing in one shows in the other. */
export function CoverageBoard({
  model,
  offices,
  quoteHref,
  children,
}: {
  model: LiveMapModel;
  offices: MapOffice[];
  quoteHref: string;
  /** The land (map-base.tsx), rendered on the server. */
  children: React.ReactNode;
}) {
  const t = useWords();
  const id = React.useId();
  const [selected, setSelected] = React.useState<string | null>(null);
  const [focus, setFocus] = React.useState<readonly [string, string] | null>(null);
  const [query, setQuery] = React.useState("");
  // What was typed while the page was still loading is in the box, but not yet in `query`.
  const searchBox = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (searchBox.current?.value) setQuery(searchBox.current.value);
  }, []);

  const cities = React.useMemo(() => model.cities.places.filter((p) => p.bookable), [model]);
  const rows = React.useMemo(() => {
    const name = new Map(model.cities.places.map((p) => [p.id, p.name]));
    const area = new Map(model.cities.places.map((p) => [p.id, p.area]));
    const country = new Map(
      model.cities.places.map((p) => [p.id, model.views.find((v) => v.places.some((q) => q.id === p.id))?.id]),
    );
    return (
      model.cities.links
        .filter((l) => l.open)
        .map((l) => ({
          ...l,
          a: name.get(l.from)!,
          b: name.get(l.to)!,
          areas: `${area.get(l.from)} ${area.get(l.to)}`,
          abroad: country.get(l.from) !== country.get(l.to),
        }))
        // What can be booked online comes first.
        .sort(
          (x, y) =>
            Number(y.services.length > 0) - Number(x.services.length > 0) ||
            Number(y.abroad) - Number(x.abroad) ||
            x.a.localeCompare(y.a) ||
            x.b.localeCompare(y.b),
        )
    );
  }, [model]);
  const states = new Set(model.cities.places.flatMap((p) => (p.open && p.shape?.startsWith("NG-") ? [p.shape] : [])));

  const needle = query.trim().toLowerCase();
  const shown = rows
    .filter((r) => !selected || r.from === selected || r.to === selected)
    // Read from the chosen city outwards.
    .map((r) => (r.to === selected ? { ...r, from: r.to, to: r.from, a: r.b, b: r.a } : r))
    .filter((r) => !needle || `${r.a} ${r.b} ${r.areas} ${r.services.join(" ")}`.toLowerCase().includes(needle));

  const select = (city: string | null) => {
    setFocus(null);
    setSelected(city);
  };
  const chip =
    "h-9 shrink-0 rounded-full border border-white/25 px-4 text-sm font-medium text-white/85 transition-colors outline-none hover:border-white hover:text-white focus-visible:ring-2 focus-visible:ring-gold-400 aria-pressed:border-gold-400 aria-pressed:bg-gold-400 aria-pressed:font-semibold aria-pressed:text-navy-950";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="relative max-md:-mx-3">
        <LiveMap
          model={model}
          offices={offices}
          selected={selected}
          focus={focus}
          onSelect={select}
          className="lg:mx-auto lg:max-w-[calc((100svh-300px)*1.751)] lg:min-w-[560px]"
        >
          {children}
        </LiveMap>
      </div>

      <div className="flex min-h-0 min-w-0 flex-col gap-4 lg:relative">
        <div className="flex flex-col gap-4 lg:absolute lg:inset-0">
          <div
            role="group"
            aria-label="Show connections from"
            className="-mx-5 no-scrollbar flex gap-2 overflow-x-auto px-5 py-0.5 md:mx-0 md:flex-wrap md:px-0"
          >
            <button type="button" className={chip} aria-pressed={selected === null} onClick={() => select(null)}>
              {t("All")}
            </button>
            {cities.map((c) => (
              <button
                key={c.id}
                type="button"
                className={chip}
                aria-pressed={selected === c.id}
                onClick={() => select(selected === c.id ? null : c.id)}
              >
                {c.name}
              </button>
            ))}
          </div>
          <div className="flex h-12 shrink-0 items-center gap-3 rounded-full border border-white/35 px-5 transition-colors focus-within:border-white focus-within:ring-[3px] focus-within:ring-white/25">
            <label htmlFor={id} className="sr-only">
              {t("Search connections")}
            </label>
            <Search aria-hidden className="size-4 text-white/75" />
            <input
              ref={searchBox}
              id={id}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search a city")}
              className="min-w-0 flex-1 bg-transparent text-[15px] text-white outline-none placeholder:text-white/65"
            />
            <span aria-live="polite" className="text-sm whitespace-nowrap text-white/75">
              {selected || needle
                ? `${shown.length} found`
                : states.size === 37
                  ? t("Every state")
                  : `${states.size} ${states.size === 1 ? "state" : "states"}`}
            </span>
          </div>
          <ul
            tabIndex={0}
            aria-label="Open connections"
            onMouseLeave={() => setFocus(null)}
            className="max-h-[300px] min-h-0 flex-1 [scrollbar-color:rgb(255_255_255/0.35)_transparent] overflow-y-auto border-t border-white/20 pr-2 outline-none focus-visible:ring-2 focus-visible:ring-gold-400 lg:max-h-none"
          >
            {shown.map((r) => (
              <li key={r.id}>
                <a
                  href={r.priced ? quoteHref : "/contact"}
                  onClick={() => r.priced && pickRoute(r.from, r.to)}
                  onMouseEnter={() => setFocus([r.from, r.to])}
                  onFocus={() => setFocus([r.from, r.to])}
                  onBlur={() => setFocus(null)}
                  className={cn(
                    "group flex items-center justify-between gap-3 border-b border-white/15 py-3 transition-[padding,background-color] duration-300 outline-none hover:bg-white/8 hover:px-3 focus-visible:bg-white/8 focus-visible:px-3",
                  )}
                >
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-x-2 font-display text-lg leading-tight font-bold tracking-[-0.02em]">
                      {r.a}
                      <ArrowRight aria-label="to" className="size-4 text-gold-400" />
                      {r.b}
                    </span>
                    <span className="block text-sm text-white/75">
                      {r.services.length ? r.services.join(", ") : t("Arranged by our team")}
                      {r.abroad ? ", international" : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-gold-400 transition-colors group-hover:text-white">
                    {r.priced ? t("Price it") : t("Ask us")}
                  </span>
                </a>
              </li>
            ))}
            {shown.length === 0 ? (
              <li className="flex flex-col items-start gap-4 py-6 text-white/80">
                <span>
                  {query.trim() ? `“${query.trim()}” isn't on the map by name.` : t("Nothing here yet.")}{" "}
                  {states.size === 37
                    ? t("We deliver to towns and cities in every state in Nigeria, so ask us for a price.")
                    : t("Ask us, and we'll tell you if we can deliver there.")}
                </span>
                <Link
                  href="/contact"
                  className="flex h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold text-navy-950 transition-colors outline-none hover:bg-gold-400 focus-visible:ring-2 focus-visible:ring-gold-400"
                >
                  {t("Ask for a price")}
                </Link>
              </li>
            ) : null}
          </ul>
        </div>
      </div>
    </div>
  );
}
