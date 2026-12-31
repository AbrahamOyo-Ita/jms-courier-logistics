"use client";

import * as React from "react";
import Link from "next/link";
import { Bike, Plane, Ship, Truck, X, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  EMPTY_FILTERS,
  filterRouteRows,
  reconcileFilters,
  routeFilterOptions,
  type RouteFilters,
  type RouteRow,
} from "@/lib/network-pages/routes";
import type { TransportMode } from "@/lib/network/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SelectBox } from "@/components/ui/select";
import { useWords } from "@/components/marketing/words";

const PAGE = 20;
const ANY = "__any";

const MODE_ICON: Record<TransportMode, LucideIcon> = { bike: Bike, van: Truck, road: Truck, air: Plane, sea: Ship };

/** Active routes with filters. Rows are built on the server from getNetwork(). */
export function RoutesTable({ rows, showPlaceholderLabel }: { rows: RouteRow[]; showPlaceholderLabel: boolean }) {
  const t = useWords();
  const [filters, setFilters] = React.useState<RouteFilters>(EMPTY_FILTERS);
  const [limit, setLimit] = React.useState(PAGE);
  const filtered = React.useMemo(() => filterRouteRows(rows, filters), [rows, filters]);
  const options = React.useMemo(() => routeFilterOptions(rows, filters), [rows, filters]);
  const shown = filtered.slice(0, limit);
  const active = Object.values(filters).some(Boolean);

  const set = (key: keyof RouteFilters) => (value: string) => {
    setLimit(PAGE);
    setFilters((f) => reconcileFilters(rows, { ...f, [key]: value === ANY ? "" : value }));
  };
  const withAny = (label: string, opts: { value: string; label: string }[]) => [{ value: ANY, label }, ...opts];

  return (
    <div className="flex flex-col gap-5">
      <div
        role="group"
        aria-label="Filter routes"
        className="grid grid-cols-[minmax(0,1fr)] gap-3 rounded-2xl border border-slate-900/15 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]"
      >
        <FilterField label={t("Origin country")}>
          {(id) => (
            <SelectBox
              id={id}
              value={filters.originCountry}
              onValueChange={set("originCountry")}
              options={withAny("Any country", options.originCountries)}
              placeholder={t("Any country")}
            />
          )}
        </FilterField>
        <FilterField label={t("Origin city")}>
          {(id) => (
            <SelectBox
              id={id}
              value={filters.originCity}
              onValueChange={set("originCity")}
              options={withAny("Any city", options.originCities)}
              placeholder={t("Any city")}
            />
          )}
        </FilterField>
        <FilterField label={t("Destination")}>
          {(id) => (
            <SelectBox
              id={id}
              value={filters.destination}
              onValueChange={set("destination")}
              options={withAny("Anywhere we serve", options.destinations)}
              placeholder={t("Anywhere we serve")}
            />
          )}
        </FilterField>
        <FilterField label={t("Service")}>
          {(id) => (
            <SelectBox
              id={id}
              value={filters.tier}
              onValueChange={set("tier")}
              options={withAny("Any service", options.tiers)}
              placeholder={t("Any service")}
            />
          )}
        </FilterField>
        <div className="flex items-end">
          <Button
            type="button"
            variant="ghost"
            disabled={!active}
            onClick={() => {
              setFilters(EMPTY_FILTERS);
              setLimit(PAGE);
            }}
            className="h-12 w-full lg:w-auto"
          >
            <X aria-hidden />
            {t("Clear")}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm text-slate-600">
          {filtered.length === rows.length
            ? `${rows.length} active routes`
            : `${filtered.length} of ${rows.length} active routes match`}
        </p>
        {showPlaceholderLabel && rows.some((r) => r.placeholder) ? (
          <Badge variant="placeholder">[PLACEHOLDER: rates and transit times awaiting JMS sign-off]</Badge>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-3xl border border-dashed border-slate-400/40 bg-white p-8">
          <p className="font-display text-lg font-bold text-slate-900">{t("No active route matches those filters.")}</p>
          <p className="text-slate-600">
            {t(
              "We only take bookings on active routes. Tell us where you need to ship and we'll email you when it opens.",
            )}
          </p>
          <Button asChild variant="outline" arrow>
            <a href="#request-route">{t("Request this route")}</a>
          </Button>
        </div>
      ) : (
        <div
          className="relative overflow-x-auto rounded-2xl border border-slate-900/15 bg-white"
          tabIndex={0}
          role="region"
          aria-label="Active JMS routes"
        >
          <table className="w-full min-w-[760px] border-collapse text-left text-sm md:text-base">
            <caption className="sr-only">
              {t("Active JMS routes with service, typical transit time and the price for a 1 kg parcel")}
            </caption>
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th scope="col" className="px-5 py-4 font-semibold text-slate-900">
                  {t("Route")}
                </th>
                <th scope="col" className="px-5 py-4 font-semibold text-slate-900">
                  {t("Service")}
                </th>
                <th scope="col" className="px-5 py-4 font-semibold text-slate-900">
                  {t("Typical transit")}
                </th>
                <th scope="col" className="px-5 py-4 font-semibold text-slate-900">
                  {t("Price for 1 kg")}
                </th>
                <th scope="col" className="px-5 py-4 font-semibold text-slate-900">
                  <span className="sr-only">{t("Actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const Icon = MODE_ICON[r.mode];
                const q = new URLSearchParams({ from: r.originCityId, to: r.destinationCityId, tier: r.tier });
                return (
                  <tr key={r.id} className="border-b border-slate-100 last:border-0">
                    <th scope="row" className="px-5 py-4 align-top font-semibold text-slate-900">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        {r.originCity} <span aria-hidden>→</span>
                        <span className="sr-only">to</span> {r.destinationCity}
                        {r.international ? (
                          <span className="rounded-full bg-gold-100 px-2 py-0.5 text-xs font-semibold text-[#6b3f00]">
                            {t("International")}
                          </span>
                        ) : r.originCityId === r.destinationCityId ? (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                            {t("Local")}
                          </span>
                        ) : null}
                      </span>
                      <span className="block text-xs font-normal text-slate-600">
                        {r.originCountryName}
                        {r.international ? ` to ${r.destinationCountryName}` : ""}
                      </span>
                    </th>
                    <td className="px-5 py-4 align-top text-slate-600">
                      <span className="inline-flex items-center gap-2 text-slate-900">
                        <Icon aria-hidden className="size-4 text-blue-700" />
                        {r.tierLabel}
                      </span>
                      {r.requiresCustoms ? (
                        <span className="block text-xs">{t("Customs clearance included")}</span>
                      ) : null}
                    </td>
                    <td className="px-5 py-4 align-top text-slate-600">{r.transit}</td>
                    <td className="px-5 py-4 align-top font-mono text-slate-900">
                      {r.samplePrice ?? <span className="font-sans text-slate-600">{t("Priced per cubic metre")}</span>}
                    </td>
                    <td className="px-5 py-4 text-right align-top">
                      <Link
                        href={`/ship?${q}`}
                        className="inline-flex min-h-10 items-center rounded-full px-3 font-medium text-blue-700 transition-colors outline-none hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        {t("Quote")}
                        <span className="sr-only">
                          : {r.originCity} to {r.destinationCity}, {r.tierLabel}
                        </span>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {filtered.length > shown.length ? (
        <Button
          type="button"
          variant="outline"
          className="w-fit self-center"
          onClick={() => setLimit((l) => l + PAGE * 2)}
        >
          Show more routes ({filtered.length - shown.length} more)
        </Button>
      ) : null}
      <p className={cn("text-xs text-slate-600")}>
        {t(
          "Prices are for one parcel of 1 kg measuring 20 × 20 × 10 cm, before duties and taxes. Your exact price depends on weight, size and service, and is confirmed when the parcel is weighed at the hub.",
        )}
      </p>
    </div>
  );
}

function FilterField({ label, children }: { label: string; children: (id: string) => React.ReactNode }) {
  const id = React.useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-slate-900">
        {label}
      </label>
      {children(id)}
    </div>
  );
}
