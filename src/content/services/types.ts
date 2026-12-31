import type { Parcel } from "@/lib/pricing/engine";
import type { ServiceTier } from "@/lib/network/types";
import type { NetworkScope } from "@/lib/services/network-scope";

/**
 * Service page content (BUILD_PROMPT Phase 1B "/services/[slug]"). Plain, serialisable
 * data so it can move to the CMS unchanged: icons are names, images are paths, and
 * prices and transit times are never stored here (they come from the network seed
 * and the pricing engine).
 */

export const SERVICE_SLUGS = [
  "air-express",
  "road-freight",
  "sea-cargo",
  "local-delivery",
  "nationwide-delivery",
  "buy-and-ship",
  "ecommerce-fulfilment",
] as const;
export type ServiceSlug = (typeof SERVICE_SLUGS)[number];

/** Icon names resolved to Lucide icons in `src/components/marketing/services/icons.ts`. */
export type ServiceIconName =
  | "plane"
  | "truck"
  | "ship"
  | "bike"
  | "map-pin"
  | "shopping-bag"
  | "warehouse"
  | "file-text"
  | "package"
  | "boxes"
  | "store"
  | "shirt"
  | "smartphone"
  | "scale"
  | "briefcase"
  | "user"
  | "clock"
  | "shield-check"
  | "scan-line"
  | "bell"
  | "wallet"
  | "route"
  | "globe"
  | "building"
  | "receipt"
  | "undo"
  | "home"
  | "camera"
  | "factory"
  | "heart"
  | "search"
  | "credit-card"
  | "link"
  | "message"
  | "armchair"
  | "ticket"
  | "gauge";

export type ServiceImage = { src: string; alt: string };

/** The 10 supplied photos with their agreed alt text. */
export const SERVICE_IMAGES = {
  airLoading: {
    src: "/images/hero/dusk-cargo-loading-operation.jpg",
    alt: "Ground crew in JMS blue loading cargo into a freighter aircraft at dusk",
  },
  airApron: {
    src: "/images/hero/sunset-cargo-apron-operations.jpg",
    alt: "Air cargo pallets lined up on an airport apron at sunset as a plane takes off",
  },
  port: {
    src: "/images/hero/golden-hour-container-port.jpg",
    alt: "Container ship berthed beneath port cranes at sunset",
  },
  highway: {
    src: "/images/hero/golden-sunrise-highway-big-rig.jpg",
    alt: "White articulated truck on an open highway at sunrise",
  },
  vanCourier: {
    src: "/images/hero/blue-and-gold-courier-at-golden-hour.jpg",
    alt: "Courier in JMS blue carrying a parcel from a branded van on a palm-lined city street",
  },
  rider: {
    src: "/images/hero/golden-hour-delivery-ride.jpg",
    alt: "Dispatch rider on a blue motorcycle with a delivery box riding through city traffic",
  },
  scanning: {
    src: "/images/hero/warehouse-worker-scanning-package.jpg",
    alt: "Hub worker in a high-visibility vest scanning a parcel beside a sorting conveyor",
  },
  handoff: {
    src: "/images/hero/golden-hour-package-handoff.jpg",
    alt: "Smiling courier handing a parcel to a woman at her front door",
  },
  warehouse: {
    src: "/images/hero/warehouse-operations-in-golden-light.jpg",
    alt: "Warehouse manager with a tablet between stacked shelves while a forklift works",
  },
  phoneMap: {
    src: "/images/hero/golden-route-on-a-smartphone-map.jpg",
    alt: "Hand holding a phone showing a delivery route, with a parcel on the table",
  },
} as const satisfies Record<string, ServiceImage>;

export type IconCard = {
  icon: ServiceIconName;
  title: string;
  body: string;
  /** For the "bell" picture: the alert it shows. The usual one is about a parcel. */
  alert?: { title: string; body: string };
};

/** `where` is where the step happens, in 14 letters at most: it stands upright on the card. */
export type ServiceStep = { icon: ServiceIconName; where: string; title: string; body: string };

export type ServiceFaq = { question: string; answer: string };

export type ServiceContent = {
  slug: ServiceSlug;
  name: string;
  icon: ServiceIconName;
  /** One line for cards and menus. */
  summary: string;
  meta: { title: string; description: string };
  hero: { title: string; description: string; image: ServiceImage };
  overview: {
    title: string;
    paragraphs: string[];
    /** "At a glance" facts. Use `placeholder` for anything JMS has not confirmed. */
    facts: { label: string; value: string; placeholder?: boolean }[];
    image: ServiceImage;
  };
  audiences: IconCard[];
  features: IconCard[];
  stepsTitle: string;
  steps: ServiceStep[];
  network: {
    scope: NetworkScope;
    /** Shown above the transit table. */
    intro: string;
    /** Shown instead of the table when the scope has no active routes. */
    comingSoon?: { title: string; body: string };
  };
  pricing: {
    /** How this service is priced, in plain words. */
    basis: string[];
    /** A worked example computed by the pricing engine from the route's rate card. */
    example?: { originCityId: string; destinationCityId: string; tier: ServiceTier; parcel: Parcel; label: string };
    /** Fee lines that JMS has not priced yet; each renders as a placeholder. */
    pendingFees?: { label: string; detail: string }[];
  };
  packaging: { do: string[]; dont: string[] };
  restrictions: string[];
  related: ServiceSlug[];
  faqs: ServiceFaq[];
  cta: { title: string; body: string };
};
