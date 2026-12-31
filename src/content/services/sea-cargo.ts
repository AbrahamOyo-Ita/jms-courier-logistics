import { SERVICE_IMAGES, type ServiceContent } from "./types";

export const seaCargo: ServiceContent = {
  slug: "sea-cargo",
  name: "Sea Cargo",
  icon: "ship",
  summary: "Large, heavy cargo by ocean freight, priced by volume.",
  meta: {
    title: "Sea Cargo: ocean freight priced by volume",
    description:
      "JMS Sea Cargo is for large, heavy shipments that are not urgent, priced per cubic metre. See how it works and register your interest while routes are prepared.",
  },
  hero: {
    title: "The lowest cost for your biggest loads.",
    description:
      "Sea Cargo moves large, heavy goods by ocean freight and is priced by volume, not weight. Sea routes are being prepared. Register now and we'll tell you when they open.",
    image: SERVICE_IMAGES.port,
  },
  overview: {
    title: "Built for volume: furniture, machinery and full shipments of stock.",
    paragraphs: [
      "Sea freight is the most economical way to move goods that are large, heavy or both, when you can plan ahead. It suits business stock, equipment, vehicle parts, furniture and household moves.",
      "Sea Cargo is priced per cubic metre (CBM): the space your goods take up in the container. JMS will handle booking, documents and customs clearance, and arrange delivery from the port to the door.",
      "Sea routes are not live yet. We will not quote times or prices until a route is confirmed.",
    ],
    facts: [
      { label: "Mode", value: "Ocean freight, with road delivery from port" },
      { label: "Priced on", value: "Volume in cubic metres (CBM)" },
      { label: "Status", value: "Routes being prepared" },
      {
        label: "Container options",
        value: "[PLACEHOLDER: shared container or full container options]",
        placeholder: true,
      },
      { label: "Ports served", value: "[PLACEHOLDER: origin and destination ports]", placeholder: true },
    ],
    image: SERVICE_IMAGES.warehouse,
  },
  audiences: [
    {
      icon: "factory",
      title: "Importers and manufacturers",
      body: "Machinery, raw materials and large orders of stock that are planned ahead.",
    },
    {
      icon: "store",
      title: "Wholesalers and retailers",
      body: "Bulk goods where a low cost per unit matters more than speed.",
    },
    {
      icon: "home",
      title: "Families relocating",
      body: "Furniture, appliances and personal effects for a move between countries.",
    },
    {
      icon: "building",
      title: "Projects and contractors",
      body: "Building materials and equipment for construction and installation work.",
    },
  ],
  features: [
    {
      icon: "boxes",
      title: "Priced by volume",
      body: "You pay for the cubic metres your goods occupy, which suits heavy items.",
    },
    {
      icon: "globe",
      title: "Documents and clearance",
      body: "JMS will prepare the shipping and customs documents and work with clearing agents at the port.",
    },
    {
      icon: "truck",
      title: "Port to door",
      body: "Delivery from the destination port to your address by road.",
    },
    {
      icon: "scan-line",
      title: "One tracking ID",
      body: "Every milestone, from loading to customs release to delivery, on one timeline.",
    },
  ],
  stepsTitle: "From a first message to the port and the door.",
  steps: [
    {
      icon: "message",
      where: "On this page",
      title: "Register your interest",
      body: "Tell us the route, what you are shipping and roughly how much space it needs.",
    },
    {
      icon: "receipt",
      where: "By email",
      title: "Get a confirmed quote",
      body: "When the route opens we quote per CBM with the transit window for that sailing.",
    },
    {
      icon: "boxes",
      where: "At handover",
      title: "Pack and hand over",
      body: "Goods are measured, labelled and loaded. Every item is declared for customs.",
    },
    {
      icon: "ship",
      where: "At sea",
      title: "Sail, clear, deliver",
      body: "The cargo sails, clears customs at the destination port and is delivered to the door.",
    },
  ],
  network: {
    scope: { kind: "tiers", tiers: ["sea"] },
    intro: "Sea Cargo transit times are shown here once a sea route is live.",
    comingSoon: {
      title: "Sea Cargo is coming soon.",
      body: "No sea route is live yet, so we do not publish transit times or prices. Tell us where you need to ship and we'll email you as soon as a route opens.",
    },
  },
  pricing: {
    basis: [
      "Sea Cargo is priced per cubic metre (CBM). To work out CBM, multiply length × width × height in centimetres and divide by 1,000,000. A 120 × 80 × 50 cm crate is 0.48 CBM.",
      "The price will add a base rate, the volume charge for the route, a fuel surcharge and customs handling. Port charges, duties and taxes are disclosed separately.",
    ],
    pendingFees: [
      { label: "Rate per CBM", detail: "[PLACEHOLDER: sea rate card per route]" },
      { label: "Minimum charge", detail: "[PLACEHOLDER: sea minimum charge]" },
      { label: "Port and clearing charges", detail: "[PLACEHOLDER: port handling fees]" },
    ],
  },
  packaging: {
    do: [
      "Use crates or pallets for heavy and high-value items.",
      "Shrink-wrap pallets and label every piece on two sides.",
      "Protect goods from moisture: sea air is humid and salty.",
      "Make a packing list of every item and its value.",
    ],
    dont: [
      "Don't pack fuel, gas bottles or batteries without declaring them.",
      "Don't leave loose items unsecured inside furniture or crates.",
      "Don't seal crates before your packing list is complete.",
    ],
  },
  restrictions: [
    "Dangerous goods need special declarations and may not be accepted.",
    "Vehicles, used electronics and some foods have import rules in the destination country.",
    "Illegal goods, weapons and counterfeit products are never accepted.",
    "Every item must appear on the packing list with its true value.",
  ],
  related: ["road-freight", "air-express", "ecommerce-fulfilment"],
  faqs: [
    {
      question: "When will Sea Cargo be available?",
      answer:
        "Sea routes are being prepared. Register your interest on this page and we'll email you as soon as your route opens.",
    },
    {
      question: "How is sea freight priced?",
      answer:
        "Per cubic metre (CBM) of space your goods take up, not by weight. We'll publish the rate for each route when it opens.",
    },
    {
      question: "What is a CBM?",
      answer:
        "One cubic metre: a space 1 m long, 1 m wide and 1 m high. Multiply your package's length, width and height in centimetres and divide by 1,000,000 to get its CBM.",
    },
    {
      question: "Can I ship a few boxes, or only a full container?",
      answer:
        "The container options for each route will be confirmed when sea routes open. Register your interest and tell us how much you plan to ship.",
    },
  ],
  cta: {
    title: "Planning a big shipment? Get on the list.",
    body: "Tell us your route and we'll contact you when Sea Cargo opens. For anything urgent, try Road Freight or Air Express.",
  },
};
