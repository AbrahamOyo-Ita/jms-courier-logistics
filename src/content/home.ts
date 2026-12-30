import {
  BadgeCheck,
  Bell,
  Bike,
  Bus,
  Building2,
  ClipboardList,
  Clock,
  DoorOpen,
  Globe,
  Headset,
  MapPin,
  MapPinned,
  Package,
  PackageCheck,
  Plane,
  ScanLine,
  ShieldCheck,
  ShoppingBag,
  Truck,
  WifiOff,
  Zap,
  type LucideIcon,
} from "lucide-react";

/**
 * Home page copy. Describes services and product behaviour only; no figures or
 * claims JMS has not supplied (CLAUDE.md §A5 rule 12).
 */

export type ServiceCard = { title: string; body: string; href: string; image: string; icon: LucideIcon };

export const SERVICE_CARDS: ServiceCard[] = [
  {
    title: "Local Pickup & Delivery",
    body: "A dispatch rider collects from your door and delivers across the city.",
    href: "/services/local-delivery",
    image: "/images/hero/golden-hour-delivery-ride.jpg",
    icon: Bike,
  },
  {
    title: "Nationwide Parcel Delivery",
    body: "Door-to-door delivery to every state in Nigeria.",
    href: "/services/nationwide-delivery",
    image: "/images/hero/blue-and-gold-courier-at-golden-hour.jpg",
    icon: MapPin,
  },
  {
    title: "International Shipping",
    body: "Air and road services across borders, with customs paperwork handled.",
    href: "/services/air-express",
    image: "/images/hero/sunset-cargo-apron-operations.jpg",
    icon: Globe,
  },
  {
    title: "Passenger Transport",
    body: "JMS Logistics & Transport: book bus, boat and flight tickets and pay from your wallet.",
    href: "/services/passenger-transport",
    image: "/images/hero/golden-sunrise-highway-big-rig.jpg",
    icon: Bus,
  },
  {
    title: "Door-to-Door Logistics",
    body: "We collect, move and deliver, with proof of delivery at the end.",
    href: "/services",
    image: "/images/hero/golden-hour-package-handoff.jpg",
    icon: DoorOpen,
  },
  {
    title: "Business & Corporate Deliveries",
    body: "Scheduled pickups, bulk booking and monthly statements for teams.",
    href: "/business",
    image: "/images/hero/warehouse-operations-in-golden-light.jpg",
    icon: Building2,
  },
  {
    title: "Package Collection & Dispatch",
    body: "Drop off at a JMS office or book a collection from yours.",
    href: "/services/local-delivery",
    image: "/images/hero/warehouse-worker-scanning-package.jpg",
    icon: Package,
  },
  {
    title: "Express (Same Day / Next Day)",
    body: "Priority handling for urgent parcels and documents.",
    href: "/services/local-delivery",
    image: "/images/hero/dusk-cargo-loading-operation.jpg",
    icon: Zap,
  },
  {
    title: "Freight & Cargo",
    body: "Pallets and heavy goods by road, and bulky cargo by sea.",
    href: "/services/road-freight",
    image: "/images/hero/golden-sunrise-highway-big-rig.jpg",
    icon: Truck,
  },
  {
    title: "E-commerce Delivery",
    body: "Deliver your store's orders with tracking your customers can follow.",
    href: "/services/ecommerce-fulfilment",
    image: "/images/hero/golden-route-on-a-smartphone-map.jpg",
    icon: ShoppingBag,
  },
  {
    title: "Buy & Ship",
    body: "We buy from overseas stores for you and ship it home.",
    href: "/services/buy-and-ship",
    image: "/images/hero/golden-hour-container-port.jpg",
    icon: Plane,
  },
];

export const HOW_IT_WORKS = [
  {
    title: "Book online",
    body: "Get an instant quote, enter the addresses and pay securely. You get a tracking ID straight away.",
    icon: ClipboardList,
  },
  {
    title: "We collect or you drop off",
    body: "A rider collects from your door, or you drop the parcel at a JMS office.",
    icon: DoorOpen,
  },
  {
    title: "We move it by air, road or sea",
    body: "Your parcel is scanned at every handover, so each step appears on your timeline.",
    icon: Truck,
  },
  {
    title: "Delivered with proof",
    body: "The receiver gets the parcel at the door, and you get a photo, signature or delivery code as proof.",
    icon: PackageCheck,
  },
] as const;

export const PILLARS: { title: string; body: string; icon: LucideIcon }[] = [
  {
    title: "On-Time Delivery",
    body: "Every quote shows the transit window before you pay, and your timeline shows progress against it.",
    icon: Clock,
  },
  {
    title: "Safe & Secure",
    body: "Every parcel is scanned at each handover, and delivery needs a photo, signature or code.",
    icon: ShieldCheck,
  },
  {
    title: "Trusted Partner",
    body: "Every rider and partner company is checked and approved by JMS staff before they carry a parcel.",
    icon: BadgeCheck,
  },
  {
    title: "Dedicated Support",
    body: "Real people answer by phone, email and WhatsApp, with your tracking history in front of them.",
    icon: Headset,
  },
];

/** `card` is the message the app section shows beside the phone for that feature. */
export const APP_FEATURES = [
  {
    title: "Push updates",
    body: "A notification at every milestone, even with the app closed.",
    icon: Bell,
    card: { title: "Out for delivery", body: "JMS-NG-NG-000431 is on its way to you." },
  },
  {
    title: "Scan to track",
    body: "Point your camera at a label's QR code to open its timeline.",
    icon: ScanLine,
    card: { title: "Label scanned", body: "JMS-NG-NG-000431 is on the road." },
  },
  {
    title: "Saved addresses",
    body: "Book repeat deliveries in a few taps.",
    icon: MapPinned,
    card: { title: "Send to Mum again?", body: "Her address is saved. Choose a size and pay." },
  },
  {
    title: "Works offline",
    body: "Your recent shipments stay readable with no signal.",
    icon: WifiOff,
    card: { title: "You're offline", body: "Your recent shipments are still here to read." },
  },
] as const;

export const BUY_AND_SHIP_STEPS = [
  {
    title: "Send us the link",
    body: "Paste the product link from an overseas store and tell us the size, colour and quantity.",
  },
  {
    title: "Pay one quote",
    body: "We send a single quote that covers the item, the store's delivery to our partner and shipping to you.",
  },
  { title: "We buy and receive it", body: "We place the order, receive the item and check it before it ships." },
  { title: "Shipped to your door", body: "It travels on our international network with its own JMS tracking ID." },
] as const;

export const BUSINESS_FEATURES = [
  { title: "Bulk CSV upload", body: "Book hundreds of shipments from one spreadsheet." },
  { title: "Business wallet and credit billing", body: "Top up once, pay per shipment, get monthly statements." },
  { title: "Delivery analytics", body: "On-time rates, costs and volumes by route." },
  { title: "API and webhooks", body: "Create shipments and get tracking events in your own system." },
  { title: "Volume pricing", body: "Rates that reflect how much you ship." },
] as const;

export const SAMPLE_API_REQUEST = `POST /v1/shipments
Authorization: Bearer sk_test_••••••••
Content-Type: application/json

{
  "service": "standard",
  "from": { "city": "lagos", "name": "Ada Store" },
  "to":   { "city": "abuja", "name": "T. Bello",
            "phone": "+2348000000000" },
  "parcels": [{ "weight_kg": 1.2,
                "dimensions_cm": [30, 20, 10] }],
  "reference": "ORDER-1042"
}`;

export const PARTNER_TRACKS = [
  {
    title: "Ride with JMS",
    body: "Independent dispatch riders who want steady delivery work in their city.",
    benefits: [
      "Jobs sent to your phone in the JMS app",
      "Earnings paid out to your bank account",
      "Choose when you're online",
    ],
    href: "/partners/apply/rider",
    cta: "Apply as a rider",
    icon: Bike,
  },
  {
    title: "Partner as a courier company",
    body: "Courier and freight companies who want to carry JMS shipments on their routes.",
    benefits: [
      "Shipments assigned on the routes you serve",
      "One dashboard for jobs, scans and payouts",
      "Performance reports for your team",
    ],
    href: "/partners/apply/courier",
    cta: "Apply as a partner",
    icon: Building2,
  },
] as const;
