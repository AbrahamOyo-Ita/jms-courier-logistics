import Link from "next/link";

import { MAP_ATTRIBUTION } from "@/content/geo/west-africa";
import type { LiveMapModel } from "@/lib/network/live-map-view";
import type { Office } from "@/lib/network/types";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { CoverageBoard } from "@/components/marketing/network/coverage-board";
import { MapBase } from "@/components/marketing/network/map-base";
import { Section } from "@/components/marketing/section";

/**
 * §10 Coverage and network. Everything drawn comes from the live map (bookable routes plus
 * what staff add at /admin/live-map). An office gets a pin once its exact position is
 * confirmed in the admin.
 */
export function CoverageSection({
  model,
  offices,
  quoteHref = "#quote",
}: {
  model: LiveMapModel;
  offices: Office[];
  /** Where the quote form is, seen from this page. */
  quoteHref?: string;
}) {
  return (
    <Section labelledBy="coverage-heading" tone="dark" className="md:py-24 lg:pt-28">
      <div className="flex flex-col gap-8 lg:gap-10">
        <SectionHeading
          headingId="coverage-heading"
          tone="dark"
          title="Local, nationwide and across borders."
          description="Pick a city to see everywhere it reaches, or watch parcels cross the map."
          actions={
            <Button asChild variant="glass" arrow>
              <Link href="/network">See the full network</Link>
            </Button>
          }
        />
        <CoverageBoard
          model={model}
          quoteHref={quoteHref}
          offices={offices
            .filter((o) => !o.approximateLocation)
            .map((o) => ({ id: o.id, name: o.name, href: `/network/offices/${o.slug}`, lat: o.lat, lng: o.lng }))}
        >
          <MapBase model={model} />
        </CoverageBoard>
        <p className="text-xs text-white/60">{MAP_ATTRIBUTION}</p>
      </div>
    </Section>
  );
}
