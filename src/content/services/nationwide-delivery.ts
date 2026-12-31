import { SERVICE_IMAGES, type ServiceContent } from "./types";

export const nationwideDelivery: ServiceContent = {
  slug: "nationwide-delivery",
  name: "Nationwide Delivery",
  icon: "map-pin",
  summary: "Door-to-door delivery between cities across Nigeria.",
  meta: {
    title: "Nationwide Delivery across Nigeria",
    description:
      "Send parcels between cities across Nigeria with JMS Nationwide Delivery. Express or Standard, door to door, with one tracking ID and proof of delivery.",
  },
  hero: {
    title: "From one city to another, door to door across Nigeria.",
    description:
      "JMS Nationwide Delivery moves documents and parcels between Nigerian cities. Pick Express or Standard, then track every hub scan until it reaches the door.",
    image: SERVICE_IMAGES.vanCourier,
  },
  overview: {
    title: "One booking, one tracking ID, any city on our network.",
    paragraphs: [
      "Nationwide Delivery connects the Nigerian cities on our network. A rider collects from the sender, the parcel is sorted at a hub, travels by road or air with an approved partner, and a rider delivers at the other end.",
      "Express gives priority handling on the fastest available service. Standard moves by road and is the most economical choice for everyday parcels.",
      "Both service levels include tracking at every handover, notifications for sender and receiver, and proof of delivery.",
    ],
    facts: [
      { label: "Coverage", value: "Nigerian cities with an active route" },
      { label: "Service levels", value: "Express and Standard" },
      { label: "Priced on", value: "Chargeable weight and distance band" },
      { label: "Proof of delivery", value: "One-time code, signature or photo" },
      { label: "Pickup areas within each city", value: "[PLACEHOLDER: pickup coverage per city]", placeholder: true },
    ],
    image: SERVICE_IMAGES.scanning,
  },
  audiences: [
    {
      icon: "store",
      title: "Online sellers",
      body: "Ship orders to customers in other states with tracking you can share.",
    },
    {
      icon: "briefcase",
      title: "SMEs and distributors",
      body: "Move stock and samples between branches, agents and buyers.",
    },
    {
      icon: "file-text",
      title: "Documents and legal",
      body: "Court papers, certificates and contracts between cities, signed for on delivery.",
    },
    {
      icon: "heart",
      title: "Family and friends",
      body: "Gifts, foodstuff in sealed packs and personal items for people in other states.",
    },
  ],
  features: [
    {
      icon: "gauge",
      title: "Express or Standard",
      body: "Choose speed or value. Both are shown with their price and delivery window.",
    },
    {
      icon: "scan-line",
      title: "Hub scans",
      body: "Each parcel is weighed, labelled and scanned at the origin and destination hubs.",
    },
    {
      icon: "route",
      title: "One tracking ID",
      body: "Your JMS tracking ID stays the same from pickup to delivery.",
    },
    {
      icon: "bell",
      title: "Notifications",
      body: "SMS, email and push updates for sender and receiver at each milestone.",
    },
    {
      icon: "shield-check",
      title: "Verified riders and partners",
      body: "Every rider and partner company is approved by JMS staff.",
    },
    {
      icon: "camera",
      title: "Proof of delivery",
      body: "Delivery is confirmed with a code, signature or photo.",
    },
  ],
  stepsTitle: "One state to another, one tracking ID.",
  steps: [
    {
      icon: "search",
      where: "On your phone",
      title: "Get a quote",
      body: "Choose the pickup and destination cities, then enter the weight and box size.",
    },
    {
      icon: "credit-card",
      where: "At checkout",
      title: "Choose and pay",
      body: "Pick Express or Standard. Item descriptions are screened before payment.",
    },
    {
      icon: "scan-line",
      where: "At our hub",
      title: "Pickup and hub",
      body: "A rider collects, or you drop off at a JMS office. The parcel is weighed and sorted.",
    },
    {
      icon: "truck",
      where: "State to state",
      title: "Line haul and delivery",
      body: "The parcel travels to the destination hub and a rider delivers it to the door.",
    },
  ],
  network: {
    scope: { kind: "domestic", country: "NG" },
    intro:
      "Every Nigerian city on our network can send to every other. The table shows the delivery window from each origin city across all its destinations.",
    comingSoon: {
      title: "Nationwide routes are not live yet.",
      body: "Tell us the cities you need and we'll email you when the route opens.",
    },
  },
  pricing: {
    basis: [
      "Nationwide Delivery is priced on chargeable weight: the higher of the actual and volumetric weight. Longer routes have a higher route rate.",
      "The price is a base rate plus the weight charge for the route, and a fuel surcharge. There are no customs fees on domestic deliveries.",
    ],
    example: {
      originCityId: "lagos",
      destinationCityId: "abuja",
      tier: "standard",
      parcel: { actualKg: 3, lengthCm: 40, widthCm: 30, heightCm: 20 },
      label: "A 3 kg box (40 × 30 × 20 cm), Standard, from Lagos to Abuja",
    },
  },
  packaging: {
    do: [
      "Use a sturdy box and cushion items so they cannot move.",
      "Seal foodstuff in airtight, leak-proof packs.",
      "Put the receiver's name and phone number inside the box as well as on the label.",
      "Mark fragile items when you book.",
    ],
    dont: [
      "Don't send perishable food that will spoil in transit.",
      "Don't use polythene bags alone for fragile items.",
      "Don't send cash or valuables.",
    ],
  },
  restrictions: [
    "Illegal goods, weapons, explosives and drugs are never accepted.",
    "Perishable food and live animals are not accepted.",
    "Liquids must be sealed and declared.",
    "Every item description is screened before payment.",
  ],
  related: ["local-delivery", "road-freight", "ecommerce-fulfilment"],
  faqs: [
    {
      question: "Which cities can I send to?",
      answer:
        "Any city or town in Nigeria: we deliver in all 36 states and Abuja. The cities listed on this page can be priced and booked online. For anywhere else, ask us and we'll price it for you.",
    },
    {
      question: "What is the difference between Express and Standard?",
      answer:
        "Express gets priority handling on the fastest available service. Standard moves by road and costs less. The quote shows both with their prices and delivery windows.",
    },
    {
      question: "Can I drop off instead of booking a pickup?",
      answer: "Yes. You can bring your parcel to any JMS office. Office addresses are on the network page.",
    },
    {
      question: "Can I send food?",
      answer:
        "Dry, sealed foodstuff can be sent if it is packed in leak-proof containers and declared. Fresh and perishable food is not accepted.",
    },
  ],
  cta: {
    title: "Sending to another state? We'll get it there.",
    body: "Compare Express and Standard for your route, then book in minutes.",
  },
};
