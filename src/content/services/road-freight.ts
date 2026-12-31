import { SERVICE_IMAGES, type ServiceContent } from "./types";

export const roadFreight: ServiceContent = {
  slug: "road-freight",
  name: "Road Freight",
  icon: "truck",
  summary: "Heavier parcels, pallets and bulk goods across borders by road.",
  meta: {
    title: "Road Freight: cross-border shipping by road",
    description:
      "Move heavier parcels, pallets and bulk goods across West African borders by road with JMS. Good value per kilo, customs handled, tracked from pickup to delivery.",
  },
  hero: {
    title: "Heavier loads, better value, by road.",
    description:
      "JMS Road Freight carries heavier parcels and bulk goods across borders at a lower price per kilo than air. We handle customs and track every handover.",
    image: SERVICE_IMAGES.highway,
  },
  overview: {
    title: "Good value for goods that are heavy, bulky or not urgent.",
    paragraphs: [
      "Road Freight suits shipments where a few extra days on the road save real money: stock for a shop, cartons of clothing, household goods, machine parts or market goods moving between countries.",
      "Approved freight partners move your goods by truck along the route. JMS books the trip, prepares the customs paperwork, scans the shipment at every handover and keeps you updated until it is delivered.",
      "Because road freight is less strict than air about what can travel, some items that cannot fly can go by road. Our screening checks every item before you pay.",
    ],
    facts: [
      { label: "Mode", value: "Road, with doorstep pickup and delivery" },
      { label: "Coverage", value: "Active cross-border road routes" },
      { label: "Priced on", value: "Chargeable weight (actual or volumetric, whichever is higher)" },
      { label: "Customs", value: "Border paperwork handled by JMS" },
      {
        label: "Pallet and bulk limits",
        value: "[PLACEHOLDER: maximum weight and size per shipment]",
        placeholder: true,
      },
    ],
    image: SERVICE_IMAGES.airLoading,
  },
  audiences: [
    {
      icon: "store",
      title: "Traders and shop owners",
      body: "Restock across borders without paying air prices for every kilo.",
    },
    {
      icon: "shirt",
      title: "Fashion and textiles",
      body: "Cartons of clothing, fabrics and shoes that are heavy but not urgent.",
    },
    {
      icon: "factory",
      title: "Manufacturers and distributors",
      body: "Parts, materials and finished goods moving to buyers in another country.",
    },
    {
      icon: "home",
      title: "Families and movers",
      body: "Household items and personal effects when relocating or sending home.",
    },
  ],
  features: [
    {
      icon: "scale",
      title: "Lower cost per kilo",
      body: "Road rates suit heavier shipments where air would cost far more.",
    },
    {
      icon: "boxes",
      title: "Multi-piece shipments",
      body: "Send several cartons under one booking and one tracking ID.",
    },
    {
      icon: "globe",
      title: "Border paperwork handled",
      body: "We prepare the customs documents from the item details you give at booking.",
    },
    {
      icon: "scan-line",
      title: "Scanned at every handover",
      body: "Pickup, hub, border and delivery scans appear on one tracking timeline.",
    },
    {
      icon: "shield-check",
      title: "Approved partners only",
      body: "Freight companies carrying JMS shipments are reviewed and approved by JMS staff first.",
    },
    {
      icon: "bell",
      title: "Updates at each milestone",
      body: "SMS, email and push notifications, set to your own preferences.",
    },
  ],
  stepsTitle: "Your cartons, from your shelf to their street.",
  steps: [
    {
      icon: "search",
      where: "On your phone",
      title: "Get a quote",
      body: "Enter the route, weight and box size for each carton. Road Freight appears where the route offers it.",
    },
    {
      icon: "credit-card",
      where: "At checkout",
      title: "Book and pay",
      body: "Describe every item honestly. Descriptions are screened against our prohibited items list before payment.",
    },
    {
      icon: "scale",
      where: "At your door",
      title: "Pickup or drop-off",
      body: "We collect from you or you drop off at a JMS office. Each piece is weighed, measured and labelled.",
    },
    {
      icon: "truck",
      where: "On the road",
      title: "On the road to delivery",
      body: "The shipment travels with an approved partner, clears the border and is delivered with proof of delivery.",
    },
  ],
  network: {
    scope: { kind: "tiers", tiers: ["road"] },
    intro:
      "Road Freight is live on these routes today. Transit days run from pickup to delivery; time at the border for customs checks can add to this.",
    comingSoon: {
      title: "Road Freight is not live on any route yet.",
      body: "Tell us the route you need and we'll email you when it opens.",
    },
  },
  pricing: {
    basis: [
      "Road Freight is priced on chargeable weight: the higher of the actual weight and the volumetric weight. Road uses a larger divisor than air, so bulky boxes cost less to send by road.",
      "The price is a base rate plus the weight charge for the route, a fuel surcharge and a customs and handling fee. Duties and taxes set by customs are paid separately.",
    ],
    example: {
      originCityId: "lagos",
      destinationCityId: "accra",
      tier: "road",
      parcel: { actualKg: 15, lengthCm: 50, widthCm: 40, heightCm: 40 },
      label: "A 15 kg carton (50 × 40 × 40 cm) from Lagos to Accra",
    },
  },
  packaging: {
    do: [
      "Use double-walled cartons for heavy goods and tape every seam.",
      "Keep each carton to a weight one person can lift safely.",
      "Number multi-piece shipments (1 of 3, 2 of 3, 3 of 3).",
      "Wrap goods in plastic to protect against dust and rain.",
      "Put heavy items at the bottom and fill all gaps.",
    ],
    dont: [
      "Don't reuse weak or damp cartons.",
      "Don't strap cartons together with string; book them as separate pieces.",
      "Don't pack goods you have not declared in the item list.",
      "Don't leave sharp edges or tools unprotected.",
    ],
  },
  restrictions: [
    "Illegal goods, weapons, explosives and drugs are never accepted.",
    "Some goods need import permits or licences in the destination country.",
    "Perishable food and live animals are not accepted.",
    "Goods must be declared truthfully with their real value for customs.",
    "Our screening checks every item description before payment and explains any restriction.",
  ],
  related: ["air-express", "sea-cargo", "nationwide-delivery"],
  faqs: [
    {
      question: "Is road freight slower than air?",
      answer:
        "Yes. Road takes longer, but it costs less per kilo, especially for heavy or bulky goods. The transit table on this page shows the current window for each route.",
    },
    {
      question: "Can I send several boxes in one booking?",
      answer: "Yes. Add each carton with its own weight and size. They travel under one booking and one tracking ID.",
    },
    {
      question: "Who pays duties at the border?",
      answer:
        "Duties and taxes are set by customs and are not part of our price. We tell you before shipping who is expected to pay them and how.",
    },
    {
      question: "Can items that cannot fly go by road?",
      answer:
        "Sometimes. Road rules are less strict than airline rules for some goods. Enter the item at booking and our screening will tell you.",
    },
  ],
  cta: {
    title: "Heavy load? Send it by road.",
    body: "Get a road freight quote, book online and track every border crossing.",
  },
};
