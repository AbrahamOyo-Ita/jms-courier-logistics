import Link from "next/link";
import { Clock, ExternalLink, MapPin, Navigation, Phone, type LucideIcon } from "lucide-react";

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
  phone,
  className,
}: {
  office: Office;
  city?: City;
  showPlaceholderLabel: boolean;
  detailLink?: boolean;
  headingLevel?: 2 | 3;
  /** Adds the phone line to the card. */
  phone?: string;
  className?: string;
}) {
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className={cn("flex flex-col gap-5 rounded-[28px] bg-white p-6 md:p-8", className)}>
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
      <dl className="flex flex-col divide-y divide-slate-900/10">
        <Row icon={MapPin} label="Address">
          <address className="not-italic">{office.address}</address>
        </Row>
        <Row icon={Clock} label="Opening hours">
          {office.hours ?? <PlaceholderBadge>[PLACEHOLDER: opening hours]</PlaceholderBadge>}
        </Row>
        {phone ? (
          <Row icon={Phone} label="Phone">
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="transition-colors hover:text-blue-700">
              {phone}
            </a>
          </Row>
        ) : null}
      </dl>
      {showPlaceholderLabel && office.approximateLocation ? (
        <PlaceholderBadge className="w-fit">[PLACEHOLDER: exact map pin, currently city centre]</PlaceholderBadge>
      ) : null}
      <div className="mt-auto flex flex-wrap gap-3 pt-1">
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

function Row({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[20px_minmax(0,1fr)] gap-x-4 gap-y-0.5 py-4 first:pt-0">
      <Icon aria-hidden className="row-span-2 mt-0.5 size-5 text-blue-700" />
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd className="text-lg font-medium text-slate-900">{children}</dd>
    </div>
  );
}
