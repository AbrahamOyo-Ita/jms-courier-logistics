import {
  BarChart3,
  Bike,
  Boxes,
  Building2,
  Bus,
  Code,
  DoorOpen,
  Globe,
  Handshake,
  LifeBuoy,
  MapPin,
  Package,
  PackageSearch,
  Plane,
  Receipt,
  Ship,
  ShoppingBag,
  Store,
  Truck,
  Warehouse,
  Zap,
  type LucideIcon,
} from "lucide-react";

/**
 * One source of truth for marketing navigation: header menus, mega menus, mobile
 * sheet, footer columns and the search palette all read from here.
 */

export type NavLink = { href: string; label: string; description?: string; icon?: LucideIcon };

/** JMS Logistics & Transport: passenger travel by road, sea and air (PART D). */
export const TRANSPORT_PAGE: NavLink = {
  href: "/services/passenger-transport",
  label: "Passenger Transport",
  description: "Bus, boat and flight tickets in the JMS app.",
  icon: Bus,
};

export const SERVICE_PAGES: NavLink[] = [
  {
    href: "/services/air-express",
    label: "Air Express",
    description: "Urgent parcels and documents by air.",
    icon: Plane,
  },
  {
    href: "/services/road-freight",
    label: "Road Freight",
    description: "Pallets and bulk goods by road.",
    icon: Truck,
  },
  { href: "/services/sea-cargo", label: "Sea Cargo", description: "Heavy cargo priced by volume.", icon: Ship },
  {
    href: "/services/local-delivery",
    label: "Local Delivery",
    description: "Same-day dispatch riders in the city.",
    icon: Bike,
  },
  {
    href: "/services/nationwide-delivery",
    label: "Nationwide Delivery",
    description: "Door to door in every state.",
    icon: MapPin,
  },
  {
    href: "/services/buy-and-ship",
    label: "Buy & Ship",
    description: "We buy from overseas stores for you.",
    icon: ShoppingBag,
  },
  {
    href: "/services/ecommerce-fulfilment",
    label: "E-commerce Fulfilment",
    description: "Store, pack and ship your orders.",
    icon: Warehouse,
  },
  TRANSPORT_PAGE,
];

export const BUSINESS_PAGES: NavLink[] = [
  {
    href: "/business",
    label: "Business solutions",
    description: "Accounts built for shipping every day.",
    icon: Building2,
  },
  {
    href: "/business/developers",
    label: "API and integrations",
    description: "Book and track from your own system.",
    icon: Code,
  },
  {
    href: "/services/ecommerce-fulfilment",
    label: "E-commerce fulfilment",
    description: "Warehousing, packing and returns.",
    icon: Store,
  },
  { href: "/pricing", label: "Pricing", description: "How prices are worked out.", icon: Receipt },
  {
    href: "/signup/business",
    label: "Open a business account",
    description: "Bulk booking, wallet and analytics.",
    icon: BarChart3,
  },
];

export type MainNavItem =
  | { kind: "link"; href: string; label: string }
  | {
      kind: "mega";
      id: "services" | "business";
      label: string;
      href: string;
      items: NavLink[];
      featured: { title: string; body: string; href: string; cta: string };
    };

export const MAIN_NAV: MainNavItem[] = [
  { kind: "link", href: "/", label: "Home" },
  { kind: "link", href: "/ship", label: "Ship Goods" },
  { kind: "link", href: "/track", label: "Track Parcel" },
  {
    kind: "mega",
    id: "services",
    label: "Services",
    href: "/services",
    items: SERVICE_PAGES,
    featured: {
      title: "Not sure which service?",
      body: "Enter where it's going and how big it is. We'll show every option with its price and delivery time.",
      href: "/ship",
      cta: "Get a quote",
    },
  },
  {
    kind: "mega",
    id: "business",
    label: "Business Solutions",
    href: "/business",
    items: BUSINESS_PAGES,
    featured: {
      title: "Ship in bulk",
      body: "Upload a CSV of orders, pay from one business wallet and track every parcel from one dashboard.",
      href: "/signup/business",
      cta: "Open an account",
    },
  },
  { kind: "link", href: "/network", label: "Network" },
  { kind: "link", href: "/support", label: "Support" },
];

export const PRIMARY_CTA = { href: "/ship", label: "Book a Delivery" } as const;

export const FOOTER_COLUMNS: { title: string; links: NavLink[] }[] = [
  {
    title: "Services",
    links: [...SERVICE_PAGES.map(({ href, label }) => ({ href, label })), { href: "/services", label: "All services" }],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About JMS" },
      { href: "/network", label: "Network and offices" },
      { href: "/careers", label: "Careers" },
      { href: "/blog", label: "Blog" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Business",
    links: [
      { href: "/business", label: "Business solutions" },
      { href: "/business/developers", label: "Developers and API" },
      { href: "/pricing", label: "Pricing" },
      { href: "/signup/business", label: "Open a business account" },
    ],
  },
  {
    title: "Partners",
    links: [
      { href: "/partners", label: "Partner with JMS" },
      { href: "/partners/riders", label: "Become a rider" },
      { href: "/partners/couriers", label: "Courier and freight partners" },
    ],
  },
  {
    title: "Support",
    links: [
      { href: "/support", label: "Help centre" },
      { href: "/track", label: "Track a parcel" },
      { href: "/ship", label: "Get a quote" },
      { href: "/faq", label: "FAQ" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/legal/terms", label: "Terms of service" },
      { href: "/legal/privacy", label: "Privacy policy" },
      { href: "/legal/prohibited-items", label: "Prohibited items" },
      { href: "/legal/claims-policy", label: "Claims policy" },
      { href: "/legal/shipping-policy", label: "Shipping policy" },
      { href: "/legal/cookies", label: "Cookie policy" },
    ],
  },
];

/** Pages offered by the search palette (help articles join in Phase 1B). */
export const SEARCH_PAGES: (NavLink & { group: string; keywords?: string[] })[] = [
  {
    group: "Ship and track",
    href: "/ship",
    label: "Get a quote and book",
    icon: Package,
    keywords: ["price", "send", "book", "rates"],
  },
  {
    group: "Ship and track",
    href: "/track",
    label: "Track a parcel",
    icon: PackageSearch,
    keywords: ["status", "where"],
  },
  {
    group: "Ship and track",
    href: "/pricing",
    label: "How pricing works",
    icon: Receipt,
    keywords: ["cost", "volumetric", "weight"],
  },
  ...SERVICE_PAGES.map((s) => ({
    ...s,
    group: "Services",
    keywords: s === TRANSPORT_PAGE ? ["travel", "bus", "ticket", "ferry", "flight", "ride"] : undefined,
  })),
  { group: "Services", href: "/services", label: "All services", icon: Boxes },
  ...BUSINESS_PAGES.map((s) => ({ ...s, group: "Business" })),
  { group: "Company", href: "/about", label: "About JMS", icon: Building2 },
  {
    group: "Company",
    href: "/network",
    label: "Coverage, routes and offices",
    icon: Globe,
    keywords: ["cities", "countries", "ghana"],
  },
  {
    group: "Company",
    href: "/network/offices/calabar",
    label: "JMS office, 5 Akim Road",
    icon: DoorOpen,
    keywords: ["akim road", "calabar", "drop off", "office"],
  },
  { group: "Company", href: "/contact", label: "Contact us", icon: LifeBuoy, keywords: ["phone", "email", "whatsapp"] },
  { group: "Partners", href: "/partners/riders", label: "Become a rider", icon: Bike },
  { group: "Partners", href: "/partners/couriers", label: "Courier company partners", icon: Handshake },
  { group: "Help", href: "/support", label: "Help centre", icon: LifeBuoy },
  { group: "Help", href: "/faq", label: "Frequently asked questions", icon: Zap },
  {
    group: "Help",
    href: "/legal/prohibited-items",
    label: "Prohibited items",
    icon: Package,
    keywords: ["banned", "dangerous"],
  },
];

export type SocialLink = { network: "facebook" | "x" | "linkedin" | "instagram"; label: string; href: string };

/** Social profiles appear only once their URLs are configured ([PLACEHOLDER] until then). */
export function socialLinks(env: Record<string, string | undefined> = process.env): SocialLink[] {
  const all: [SocialLink["network"], string, string | undefined][] = [
    ["facebook", "Facebook", env.NEXT_PUBLIC_SOCIAL_FACEBOOK],
    ["x", "X (Twitter)", env.NEXT_PUBLIC_SOCIAL_X],
    ["linkedin", "LinkedIn", env.NEXT_PUBLIC_SOCIAL_LINKEDIN],
    ["instagram", "Instagram", env.NEXT_PUBLIC_SOCIAL_INSTAGRAM],
  ];
  return all.flatMap(([network, label, href]) => (href && /^https:\/\//.test(href) ? [{ network, label, href }] : []));
}
