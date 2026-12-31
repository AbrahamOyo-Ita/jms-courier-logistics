import {
  BadgeInfo,
  Ban,
  BarChart3,
  Bike,
  Boxes,
  Building2,
  Briefcase,
  Bus,
  CircleHelp,
  Code,
  DoorOpen,
  Globe,
  Handshake,
  LifeBuoy,
  MapPin,
  Newspaper,
  Package,
  PackageSearch,
  Plane,
  Receipt,
  ScrollText,
  ShieldCheck,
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

/** The company itself: who JMS is, where it works and who works with it. */
export const COMPANY_PAGES: NavLink[] = [
  { href: "/about", label: "About JMS", description: "Who we are and how we work.", icon: BadgeInfo },
  {
    href: "/network",
    label: "Network and offices",
    description: "Every city, route and office we serve.",
    icon: Globe,
  },
  { href: "/partners", label: "Partner with JMS", description: "Ways to work with our network.", icon: Handshake },
  { href: "/partners/riders", label: "Become a rider", description: "Dispatch work in your own city.", icon: Bike },
  {
    href: "/partners/couriers",
    label: "Courier and freight partners",
    description: "Carry JMS shipments on your routes.",
    icon: Truck,
  },
  { href: "/careers", label: "Careers", description: "Open roles at JMS.", icon: Briefcase },
  { href: "/blog", label: "Blog", description: "Shipping guides and JMS news.", icon: Newspaper },
  { href: "/contact", label: "Contact", description: "Phone, email, WhatsApp and our office.", icon: LifeBuoy },
];

export const SUPPORT_PAGES: NavLink[] = [
  { href: "/support", label: "Help centre", description: "Guides for every step of a delivery.", icon: LifeBuoy },
  { href: "/faq", label: "FAQ", description: "Short answers to common questions.", icon: CircleHelp },
  { href: "/pricing", label: "How pricing works", description: "Weight, size and what you pay.", icon: Receipt },
  {
    href: "/legal/prohibited-items",
    label: "Prohibited items",
    description: "Check what we can't carry.",
    icon: Ban,
  },
  {
    href: "/legal/claims-policy",
    label: "Claims policy",
    description: "If something is lost or damaged.",
    icon: ShieldCheck,
  },
  {
    href: "/legal/shipping-policy",
    label: "Shipping policy",
    description: "Collection, delivery and returns.",
    icon: ScrollText,
  },
];

export type MainNavItem =
  | { kind: "link"; href: string; label: string }
  | {
      kind: "mega";
      id: "services" | "business" | "about" | "support";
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
    label: "Business",
    href: "/business",
    items: BUSINESS_PAGES,
    featured: {
      title: "Ship in bulk",
      body: "Upload a CSV of orders, pay from one business wallet and track every parcel from one dashboard.",
      href: "/signup/business",
      cta: "Open an account",
    },
  },
  {
    kind: "mega",
    id: "about",
    label: "About",
    href: "/about",
    items: COMPANY_PAGES,
    featured: {
      title: "Global delivery. Local connection.",
      body: "We move goods by road, air and sea: across town, across Nigeria and around the world.",
      href: "/about",
      cta: "Know about us",
    },
  },
  {
    kind: "mega",
    id: "support",
    label: "Support",
    href: "/support",
    items: SUPPORT_PAGES,
    featured: {
      title: "Need a person?",
      body: "Call, email or message our team. Have your tracking ID ready and we can see where your parcel is.",
      href: "/contact",
      cta: "Contact us",
    },
  },
];

/** The menu entry a path belongs to. The closest address wins, then the menu that lists it. */
export function currentSection(pathname: string): string | null {
  const under = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));
  let best: { href: string; length: number } | null = null;
  for (const item of MAIN_NAV) {
    // A menu's own address counts for a little more than the same address listed in another.
    const own = under(item.href) ? item.href.length + 0.5 : 0;
    const listed = item.kind === "mega" ? item.items.filter((l) => under(l.href)).map((l) => l.href.length) : [];
    const length = Math.max(own, ...listed);
    if (length > (best?.length ?? 0)) best = { href: item.href, length };
  }
  return best?.href ?? null;
}

export const PRIMARY_CTA = { href: "/ship", label: "Book a Delivery" } as const;

/** Every word in the menus, for the content editor and the layout that hands changed ones to the header. */
export const navTexts = (): { text: string; kind: "label" | "text" | "heading" | "button" }[] => {
  const all = MAIN_NAV.flatMap((item) =>
    item.kind === "link"
      ? [{ text: item.label, kind: "label" as const }]
      : [
          { text: item.label, kind: "label" as const },
          ...item.items.flatMap((l) => [
            { text: l.label, kind: "label" as const },
            ...(l.description ? [{ text: l.description, kind: "text" as const }] : []),
          ]),
          { text: item.featured.title, kind: "heading" as const },
          { text: item.featured.body, kind: "text" as const },
          { text: item.featured.cta, kind: "button" as const },
        ],
  );
  all.push({ text: PRIMARY_CTA.label, kind: "label" });
  return all.filter((t, i) => all.findIndex((x) => x.text === t.text) === i);
};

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
