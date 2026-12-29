import type { HelpCategorySlug } from "@/lib/help/types";

/** Hero photo per help category (only the supplied photos in public/images/hero). */
export const HELP_CATEGORY_IMAGES: Record<HelpCategorySlug, { src: string; alt: string }> = {
  shipping: {
    src: "/images/hero/golden-hour-package-handoff.jpg",
    alt: "A courier handing a parcel to a customer",
  },
  tracking: {
    src: "/images/hero/golden-route-on-a-smartphone-map.jpg",
    alt: "A delivery route shown on a smartphone map",
  },
  payments: {
    src: "/images/hero/warehouse-operations-in-golden-light.jpg",
    alt: "Parcels moving through a warehouse in warm light",
  },
  customs: {
    src: "/images/hero/golden-hour-container-port.jpg",
    alt: "Shipping containers stacked at a port at golden hour",
  },
  business: {
    src: "/images/hero/dusk-cargo-loading-operation.jpg",
    alt: "Cargo being loaded at dusk",
  },
  "riders-and-partners": {
    src: "/images/hero/golden-hour-delivery-ride.jpg",
    alt: "A delivery rider on the road at golden hour",
  },
  account: {
    src: "/images/hero/blue-and-gold-courier-at-golden-hour.jpg",
    alt: "A courier in blue and gold at golden hour",
  },
};

/** Useful tools and pages for each category, shown on the category page. */
export const HELP_CATEGORY_LINKS: Record<HelpCategorySlug, { title: string; body: string; href: string }[]> = {
  shipping: [
    { title: "Get a quote", body: "Prices and transit times for every service on your route.", href: "/ship" },
    {
      title: "Prohibited items",
      body: "What cannot be sent, by route and destination.",
      href: "/legal/prohibited-items",
    },
    { title: "Routes and offices", body: "Where we deliver today and where to drop off.", href: "/network" },
  ],
  tracking: [
    { title: "Track a parcel", body: "Enter your tracking ID for the latest status.", href: "/track" },
    { title: "Shipping policy", body: "How deliveries, attempts and returns work.", href: "/legal/shipping-policy" },
    { title: "Claims policy", body: "What to do if a parcel is damaged or lost.", href: "/legal/claims-policy" },
  ],
  payments: [
    { title: "How pricing works", body: "The full pricing formula and a volumetric calculator.", href: "/pricing" },
    { title: "Get a quote", body: "See an itemised price before you book.", href: "/ship" },
    { title: "Terms of service", body: "Payment terms and your rights.", href: "/legal/terms" },
  ],
  customs: [
    { title: "Prohibited items", body: "Items blocked or restricted at the border.", href: "/legal/prohibited-items" },
    { title: "Sea cargo", body: "Shipping large, heavy cargo by sea.", href: "/services/sea-cargo" },
    { title: "Air express", body: "The fastest option across borders.", href: "/services/air-express" },
  ],
  business: [
    { title: "Business solutions", body: "Bulk booking, wallet, analytics and more.", href: "/business" },
    { title: "Developers", body: "API keys, endpoints and webhooks.", href: "/business/developers" },
    {
      title: "E-commerce fulfilment",
      body: "Ship your online orders with JMS.",
      href: "/services/ecommerce-fulfilment",
    },
  ],
  "riders-and-partners": [
    { title: "Become a rider", body: "Requirements, earnings and how to apply.", href: "/partners/riders" },
    { title: "Courier and freight partners", body: "Partner your fleet with JMS.", href: "/partners/couriers" },
    { title: "Partner with JMS", body: "How the JMS partner network works.", href: "/partners" },
  ],
  account: [
    { title: "Sign in", body: "Go to your account.", href: "/login" },
    { title: "Create an account", body: "Personal or business, free to open.", href: "/signup" },
    { title: "Privacy policy", body: "How we handle your personal data.", href: "/legal/privacy" },
  ],
};
