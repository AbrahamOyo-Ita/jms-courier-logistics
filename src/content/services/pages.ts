import type { IconCard, ServiceFaq, ServiceSlug } from "./types";

/**
 * Copy for /services, /ship and /pricing. Facts JMS has not confirmed are marked
 * `[PLACEHOLDER: …]` and rendered as placeholder badges, never as real values.
 */

/* --------------------------------- Shared ---------------------------------- */

export const INSURANCE = {
  intro:
    "Every shipment is handled with care and scanned at each handover. For extra peace of mind, you can add optional cover based on the declared value of your goods when you book.",
  cards: [
    {
      icon: "shield-check",
      title: "Optional shipment cover",
      body: "Add cover at booking for loss or damage in transit, based on the value you declare.",
    },
    {
      icon: "receipt",
      title: "Priced on declared value",
      body: "The cost of cover depends on what your goods are worth. Declare the true value: it is also what customs and claims use.",
    },
    {
      icon: "file-text",
      title: "Simple claims",
      body: "Report a problem from your account or through support with photos and your receipt. Claims follow our published claims policy.",
    },
  ] satisfies IconCard[],
  pending: [
    "[PLACEHOLDER: insurance cover levels and what each covers]",
    "[PLACEHOLDER: insurance rate and minimum premium]",
    "[PLACEHOLDER: maximum insured value per shipment]",
    "[PLACEHOLDER: standard liability without cover]",
  ],
};

export const PROHIBITED_SUMMARY = {
  never: [
    "Illegal drugs and narcotics",
    "Firearms, ammunition and explosives",
    "Counterfeit and pirated goods",
    "Cash, cheques and bearer bonds",
    "Live animals",
  ],
  restricted: [
    "Lithium batteries and power banks",
    "Perfumes, aerosols and flammable liquids",
    "Medicines and supplements",
    "Food and agricultural products",
    "High-value electronics and jewellery",
  ],
};

/* ------------------------------- /services --------------------------------- */

export const NEEDS: { title: string; body: string; icon: IconCard["icon"]; services: ServiceSlug[] }[] = [
  {
    title: "Documents",
    icon: "file-text",
    body: "Contracts, certificates and legal papers that must arrive quickly and be signed for.",
    services: ["local-delivery", "nationwide-delivery", "air-express"],
  },
  {
    title: "Parcels",
    icon: "package",
    body: "Everyday boxes for customers, family and friends, across town or across the country.",
    services: ["local-delivery", "nationwide-delivery", "air-express"],
  },
  {
    title: "Bulk cargo",
    icon: "boxes",
    body: "Heavy cartons, pallets and large loads where cost per kilo matters most.",
    services: ["road-freight", "sea-cargo"],
  },
  {
    title: "E-commerce",
    icon: "store",
    body: "Orders for online shoppers, with storage, packing, delivery and returns.",
    services: ["ecommerce-fulfilment", "nationwide-delivery", "local-delivery"],
  },
  {
    title: "Overseas shopping",
    icon: "shopping-bag",
    body: "Products from stores abroad that won't ship to you or won't take your card.",
    services: ["buy-and-ship"],
  },
];

export const INDUSTRIES: IconCard[] = [
  {
    icon: "store",
    title: "E-commerce",
    body: "Online stores and social sellers who need fast delivery, tracking customers can follow and easy returns.",
  },
  {
    icon: "shirt",
    title: "Fashion and textiles",
    body: "Many small orders and heavy cartons of stock, moved by the service that fits each one.",
  },
  {
    icon: "smartphone",
    title: "Electronics",
    body: "Higher-value goods with careful handling, proof of delivery and optional cover.",
  },
  {
    icon: "file-text",
    title: "Documents and legal",
    body: "Contracts, court papers and certificates, signed for and tracked end to end.",
  },
  {
    icon: "briefcase",
    title: "SMEs",
    body: "Business accounts with bulk booking, a shared wallet and statements for your books.",
  },
  {
    icon: "user",
    title: "Personal",
    body: "Gifts, personal items and things for family, near or far.",
  },
];

export const PRICING_SUMMARY: { title: string; body: string }[] = [
  { title: "Base rate", body: "A fixed starting price for the route and service level." },
  {
    title: "Chargeable weight",
    body: "The higher of the actual weight and the volumetric weight (or volume, for sea).",
  },
  { title: "Route rate", body: "Longer or more complex routes carry a higher rate per kilo." },
  { title: "Fuel surcharge", body: "A percentage that follows fuel costs, shown as its own line." },
  {
    title: "Customs and handling",
    body: "For international shipments only: preparing and processing customs paperwork.",
  },
  { title: "Service fee", body: "JMS's margin, included in every price you see. Never added later." },
];

export const SERVICES_FAQS: ServiceFaq[] = [
  {
    question: "Which service should I choose?",
    answer:
      "Enter your route and parcel size on the quote page. We show every service available on that route with its price and delivery window, so you can compare speed and cost side by side.",
  },
  {
    question: "Do all services include tracking?",
    answer:
      "Yes. Every shipment gets one JMS tracking ID at booking, and every scan from pickup to delivery appears on the tracking page.",
  },
  {
    question: "Can I send internationally?",
    answer:
      "Yes, on our active international routes, by Air Express or Road Freight. More routes are added as they open. See the network page for the current list.",
  },
  {
    question: "Do you pick up from my home or office?",
    answer: "Yes. You can book a pickup by a verified rider, or drop off at a JMS office if you prefer.",
  },
  {
    question: "How do I know an item is allowed?",
    answer:
      "Every item description is screened against our prohibited items list before you pay. If something is restricted, we explain why and what your options are.",
  },
  {
    question: "Do you offer business accounts?",
    answer:
      "Yes. Business accounts get bulk booking, a shared wallet, team access and statements. See Business solutions for details.",
  },
];

/* ---------------------------------- /ship ---------------------------------- */

export const BEFORE_BOOKING: { title: string; items: string[] }[] = [
  {
    title: "About you",
    items: [
      "Your full name, phone number and email",
      "A valid government ID for international shipments",
      "Business details if you ship as a company",
    ],
  },
  {
    title: "Addresses",
    items: [
      "Pickup address, or the JMS office where you'll drop off",
      "Receiver's full name, phone number and delivery address",
      "Landmarks or directions that help the rider find the place",
    ],
  },
  {
    title: "Item details",
    items: [
      "An honest description of every item",
      "Weight and box size (length, width, height)",
      "The value of the goods, for customs and cover",
    ],
  },
];

export const PACKAGING_TIPS: { title: string; body: string }[] = [
  {
    title: "Choose a strong box",
    body: "Use a rigid box in good condition. Double-walled cartons are best for heavy goods.",
  },
  {
    title: "Cushion everything",
    body: "Wrap items separately and fill gaps so nothing moves when you shake the box.",
  },
  {
    title: "Seal it well",
    body: "Tape every seam in an H pattern. Avoid string and loose wrapping.",
  },
  {
    title: "Measure honestly",
    body: "Measure the packed box at its longest points. Hub measurements decide the final price.",
  },
];

export const CUSTOMS_POINTS: { title: string; body: string }[] = [
  {
    title: "Declare every item",
    body: "Describe each item and its true value. We use these details to prepare the commercial invoice and customs forms.",
  },
  {
    title: "Our handling fee",
    body: "International prices include a customs and handling fee for preparing and processing the paperwork. It is shown as its own line in the quote.",
  },
  {
    title: "Duties and taxes",
    body: "Import duties and taxes are set by the destination country's customs authority. They are not part of the JMS price and are paid separately.",
  },
  {
    title: "Restricted goods",
    body: "Some goods need permits or licences to cross a border. Our screening flags these before you pay.",
  },
];

export const SHIP_FAQS: ServiceFaq[] = [
  {
    question: "Is the quote the final price?",
    answer:
      "The quote uses the weight and size you enter. Your parcel is weighed and measured at the hub; if the numbers differ, we show you the new price before it moves.",
  },
  {
    question: "Do I need an account to book?",
    answer:
      "You can get a quote without an account. To book and pay, sign in or create a free account. Your quote is kept while you sign in.",
  },
  {
    question: "How do I pay?",
    answer:
      "You pay online when you book. Business accounts can also pay from a wallet. Available payment methods are shown at checkout.",
  },
  {
    question: "Why can't I see my city?",
    answer:
      "Only routes we serve today are listed. If your route is missing, use the notify-me option in the calculator and we'll email you when it opens.",
  },
  {
    question: "Can I drop off instead of booking a pickup?",
    answer: "Yes. Choose drop-off at booking and bring the parcel to the JMS office listed on this page.",
  },
  {
    question: "Are duties included for international shipments?",
    answer:
      "No. Our price includes a customs and handling fee. Duties and taxes are set by customs and are paid separately.",
  },
];

/* -------------------------------- /pricing --------------------------------- */

export const PRICING_FAQS: ServiceFaq[] = [
  {
    question: "Why do I pay for volumetric weight?",
    answer:
      "Vehicles and aircraft run out of space before they run out of weight. A large, light box takes the room of a heavier one, so it is charged on its volumetric weight when that is higher.",
  },
  {
    question: "Is the fuel surcharge fixed?",
    answer:
      "It is a percentage set on each route's rate card and shown as its own line in every quote. It may change when fuel costs change, and the quote always shows the current figure.",
  },
  {
    question: "Are there hidden fees?",
    answer:
      "No. Every line of the price is shown before you pay. Duties and taxes for international shipments are set by customs and are disclosed as separate from our price.",
  },
  {
    question: "Why is the price different after weighing?",
    answer:
      "Quotes use the weight and size you enter. If the hub's measurements are different, the price is recalculated with the same rate card and shown to you before the parcel moves.",
  },
  {
    question: "Do businesses get lower rates?",
    answer:
      "Business accounts with regular volume can qualify for volume pricing. Talk to our team about your shipping volumes.",
  },
  {
    question: "What currency will I pay in?",
    answer:
      "Prices are shown in the currency of the route's rate card, for example naira for shipments starting in Nigeria and cedis for shipments starting in Ghana.",
  },
];
