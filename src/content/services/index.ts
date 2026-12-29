import { SERVICE_PAGES } from "@/lib/marketing/site-map";

import { airExpress } from "./air-express";
import { buyAndShip } from "./buy-and-ship";
import { ecommerceFulfilment } from "./ecommerce-fulfilment";
import { localDelivery } from "./local-delivery";
import { nationwideDelivery } from "./nationwide-delivery";
import { roadFreight } from "./road-freight";
import { seaCargo } from "./sea-cargo";
import { SERVICE_SLUGS, type ServiceContent, type ServiceSlug } from "./types";

export * from "./types";

/** Service page content keyed by slug. Phase 5 can serve the same shape from the CMS. */
export const SERVICES: Record<ServiceSlug, ServiceContent> = {
  "air-express": airExpress,
  "road-freight": roadFreight,
  "sea-cargo": seaCargo,
  "local-delivery": localDelivery,
  "nationwide-delivery": nationwideDelivery,
  "buy-and-ship": buyAndShip,
  "ecommerce-fulfilment": ecommerceFulfilment,
};

export function isServiceSlug(slug: string): slug is ServiceSlug {
  return (SERVICE_SLUGS as readonly string[]).includes(slug);
}

export function getService(slug: string): ServiceContent | null {
  return isServiceSlug(slug) ? SERVICES[slug] : null;
}

/** Services in navigation order (SERVICE_PAGES in the site map). */
export function listServices(): ServiceContent[] {
  return SERVICE_PAGES.map((p) => p.href.replace("/services/", "")).flatMap((slug) => {
    const s = getService(slug);
    return s ? [s] : [];
  });
}
