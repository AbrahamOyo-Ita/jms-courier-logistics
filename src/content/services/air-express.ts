import { SERVICE_IMAGES, type ServiceContent } from "./types";

export const airExpress: ServiceContent = {
  slug: "air-express",
  name: "Air Express",
  icon: "plane",
  summary: "Urgent parcels and documents across borders by air.",
  meta: {
    title: "Air Express: international parcels by air",
    description:
      "Send urgent documents and parcels across borders by air with JMS Air Express. Door-to-door tracking, customs handled for you and clear prices before you pay.",
  },
  hero: {
    title: "When it can't wait, send it by air.",
    description:
      "JMS Air Express is our fastest way to move documents and parcels across borders. We collect, clear customs and deliver to the door, with one tracking ID the whole way.",
    image: SERVICE_IMAGES.airApron,
  },
  overview: {
    title: "The fastest option on every international route we serve.",
    paragraphs: [
      "Air Express is built for shipments where time matters more than cost: signed contracts, passports and visa papers, samples for a buyer, spare parts that keep a business running, or a gift that has to arrive on the day.",
      "We handle the whole journey. A rider collects from your door or you drop off at a JMS office, we book the air leg with an approved partner, prepare the customs paperwork, and a verified rider delivers at the other end.",
      "You see every scan on one tracking page and get updates by SMS, email and push notification.",
    ],
    facts: [
      { label: "Mode", value: "Air, with road pickup and delivery" },
      { label: "Coverage", value: "Active international routes only" },
      { label: "Priced on", value: "Chargeable weight (actual or volumetric, whichever is higher)" },
      { label: "Customs", value: "Clearance paperwork handled by JMS" },
      { label: "Maximum weight per piece", value: "[PLACEHOLDER: air weight limit per piece]", placeholder: true },
    ],
    image: SERVICE_IMAGES.airLoading,
  },
  audiences: [
    {
      icon: "file-text",
      title: "Documents and legal papers",
      body: "Contracts, certificates, visa and admission papers that must arrive fast and be signed for.",
    },
    {
      icon: "briefcase",
      title: "Businesses with deadlines",
      body: "Samples, spare parts and urgent stock that keep orders and machines moving.",
    },
    {
      icon: "store",
      title: "Online sellers",
      body: "Higher-value orders where customers pay for speed and want to track every step.",
    },
    {
      icon: "heart",
      title: "Families abroad",
      body: "Gifts, personal items and care packages for loved ones on the other side of the border.",
    },
  ],
  features: [
    {
      icon: "clock",
      title: "Fastest transit we offer",
      body: "Air Express is the quickest tier on every international route where it is available.",
    },
    {
      icon: "globe",
      title: "Customs handled",
      body: "We prepare the commercial invoice and customs documents from the details you give at booking.",
    },
    {
      icon: "scan-line",
      title: "Scanned at every handover",
      body: "Pickup, hub, airport, customs and delivery scans all appear on one tracking timeline.",
    },
    {
      icon: "bell",
      title: "Updates as they happen",
      body: "SMS, email and push notifications at each milestone, set to your preferences.",
    },
    {
      icon: "camera",
      title: "Proof of delivery",
      body: "Every delivery is confirmed with a one-time code, a signature or a photo.",
    },
    {
      icon: "receipt",
      title: "Clear price up front",
      body: "Base rate, weight charge, fuel and customs handling are shown before you pay.",
    },
  ],
  stepsTitle: "From your door to the runway, and on to theirs.",
  steps: [
    {
      icon: "search",
      where: "On your phone",
      title: "Get a quote",
      body: "Enter the pickup and destination cities, weight and box size. Air Express appears when the route offers it.",
    },
    {
      icon: "credit-card",
      where: "At checkout",
      title: "Book and pay",
      body: "Add sender, receiver and item details. Item descriptions are screened against our prohibited items list before payment.",
    },
    {
      icon: "bike",
      where: "At your door",
      title: "Pickup or drop-off",
      body: "A verified rider collects from your door, or you bring the parcel to a JMS office. It is weighed and labelled at the hub.",
    },
    {
      icon: "plane",
      where: "In the air",
      title: "Fly, clear, deliver",
      body: "The parcel flies with an approved partner, clears customs and is delivered by a rider who confirms with a code or photo.",
    },
  ],
  network: {
    scope: { kind: "tiers", tiers: ["air_express"] },
    intro:
      "These are the routes where Air Express is live today. Transit days count from pickup to delivery and do not include time spent in customs.",
    comingSoon: {
      title: "Air Express is not live on any route yet.",
      body: "Tell us where you need to send and we'll email you as soon as the route opens.",
    },
  },
  pricing: {
    basis: [
      "Air Express is priced on chargeable weight: the higher of the actual weight and the volumetric weight (length × width × height in cm, divided by the air divisor).",
      "The price adds a base rate, the weight charge for the route, a fuel surcharge and a customs and handling fee for international shipments. Duties and taxes set by customs are separate.",
    ],
    example: {
      originCityId: "lagos",
      destinationCityId: "accra",
      tier: "air_express",
      parcel: { actualKg: 2, lengthCm: 30, widthCm: 20, heightCm: 15 },
      label: "A 2 kg box (30 × 20 × 15 cm) from Lagos to Accra",
    },
  },
  packaging: {
    do: [
      "Use a strong, rigid box with room for padding on every side.",
      "Wrap each item separately and fill gaps so nothing moves when shaken.",
      "Seal all seams with packing tape in an H pattern.",
      "Put documents in a waterproof sleeve or envelope.",
      "Remove or cover old labels and barcodes.",
    ],
    dont: [
      "Don't pack liquids, aerosols, batteries or perfumes without checking the prohibited items list first.",
      "Don't use soft bags or sacks for fragile items.",
      "Don't over-fill a box until it bulges; it will be measured larger.",
      "Don't put cash or valuables in a parcel.",
    ],
  },
  restrictions: [
    "Dangerous goods (flammables, compressed gases, corrosives, explosives) cannot fly.",
    "Lithium batteries, perfumes and aerosols are restricted by airlines and need checking before booking.",
    "Cash, precious metals and items illegal in the origin or destination country are not accepted.",
    "Food, medicines and cosmetics may need permits or extra documents at customs.",
    "Some items are allowed by road but not by air. Our screening tells you before you pay.",
  ],
  related: ["road-freight", "sea-cargo", "buy-and-ship"],
  faqs: [
    {
      question: "Which countries can I send to by Air Express?",
      answer:
        "The routes listed on this page can be priced and booked online. The International map on the Network page shows every country we deliver to; for the ones that aren't online yet, ask us for a price.",
    },
    {
      question: "Are customs duties included in the price?",
      answer:
        "No. Our price includes a customs and handling fee for preparing and processing the paperwork. Duties and taxes are set by the destination country's customs authority and are paid separately.",
    },
    {
      question: "Why was I charged for more weight than my parcel weighs?",
      answer:
        "Airlines charge for the space a parcel takes up as well as its weight. If your box is large and light, its volumetric weight is higher than its actual weight and that is what you are charged for. Our pricing page has a calculator.",
    },
    {
      question: "What documents do I need?",
      answer:
        "A valid ID for the sender, full addresses and phone numbers for sender and receiver, and an honest description and value for every item. We use these to prepare the customs documents.",
    },
    {
      question: "Can I send batteries or perfume by air?",
      answer:
        "Airlines restrict these items. Enter them in the item description when you book and our screening will tell you whether they can travel, or whether road freight is a better option.",
    },
  ],
  cta: {
    title: "Need it there fast? Price it by air.",
    body: "Get an Air Express quote in seconds, then book and track in one place.",
  },
};
