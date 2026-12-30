import Link from "next/link";
import { Clock, ExternalLink, MapPin, Navigation } from "lucide-react";

import { cn } from "@/lib/utils";
import type { City, Office } from "@/lib/network/types";
import { OFFICE_KIND_LABEL, directionsUrl, mapSearchUrl } from "@/lib/network-pages/offices";
import { PlaceholderBadge } from "@/components/marketing/page/blocks";
import { Button } from "@/components/ui/button";

/** Office or hub summary card with address, hours and map links. */
export function OfficeCard({
  office,
  city,
  showPlaceholderLabel,
  detailLink = true,
  headingLevel = 3,
  className,
}: {
  office: Office;
  city?: City;
  showPlaceholderLabel: boolean;
  detailLink?: boolean;
  headingLevel?: 2 | 3;
  className?: string;
}) {
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className={cn("flex flex-col gap-5 rounded-3xl border border-slate-900/15 bg-white p-6 md:p-8", className)}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-12 place-items-center rounded-full bg-accent text-blue-700">
          <MapPin aria-hidden className="size-6" />
        </span>
        <div className="flex min-w-0 flex-col">
          <H className="font-display text-xl font-bold text-slate-900">{office.name}</H>
          <p className="text-sm text-slate-600">
            {OFFICE_KIND_LABEL[office.kind]}
            {city ? ` · ${city.region}${city.countryCode === "NG" ? " State" : ""}` : ""}
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <dt className="text-sm font-medium text-slate-900">Address</dt>
          <dd>
            <address className="text-slate-600 not-italic">{office.address}</address>
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
            <Clock aria-hidden className="size-4" /> Opening hours
          </dt>
          <dd className="text-slate-600">
            {office.hours ?? <PlaceholderBadge>[PLACEHOLDER: opening hours]</PlaceholderBadge>}
          </dd>
        </div>
      </dl>
      {showPlaceholderLabel && office.approximateLocation ? (
        <PlaceholderBadge className="w-fit">[PLACEHOLDER: exact map pin, currently city centre]</PlaceholderBadge>
      ) : null}
      <div className="flex flex-wrap gap-3">
        {detailLink ? (
          <Button asChild variant="primary" arrow>
            <Link href={`/network/offices/${office.slug}`}>
              Office details<span className="sr-only">: {office.name}</span>
            </Link>
          </Button>
        ) : null}
        <Button asChild variant="outline">
          <a href={directionsUrl(office)} target="_blank" rel="noopener noreferrer">
            <Navigation aria-hidden />
            Directions<span className="sr-only"> to {office.name} (opens Google Maps)</span>
          </a>
        </Button>
        <Button asChild variant="ghost">
          <a href={mapSearchUrl(office)} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden />
            View on map<span className="sr-only"> (opens Google Maps)</span>
          </a>
        </Button>
      </div>
    </div>
  );
}
