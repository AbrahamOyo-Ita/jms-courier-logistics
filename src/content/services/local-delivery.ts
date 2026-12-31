import { SERVICE_IMAGES, type ServiceContent } from "./types";

export const localDelivery: ServiceContent = {
  slug: "local-delivery",
  name: "Local Delivery",
  icon: "bike",
  summary: "Same-city dispatch by verified riders, with live tracking.",
  meta: {
    title: "Local Delivery: same-city dispatch riders",
    description:
      "Send parcels and documents across town with JMS. Verified dispatch riders, live tracking while your rider is on the move and proof of every delivery.",
  },
  hero: {
    title: "Across town, on time, every time.",
    description:
      "JMS Local Delivery sends documents and parcels within the same city using verified dispatch riders. Book in minutes, follow your rider on the map and get proof of delivery.",
    image: SERVICE_IMAGES.rider,
  },
  overview: {
    title: "A dispatch rider you can trust, booked in minutes.",
    paragraphs: [
      "Local Delivery is for anything that needs to get across town: an order for a customer, documents for the bank, a spare key, lunch for the office or goods from the market to your shop.",
      "Every rider is approved by JMS staff after checks on their ID, licence and vehicle papers. You see your rider's progress on the map while they are on the job, and the receiver confirms delivery with a one-time code.",
      "Choose Express for priority handling or Standard for the best price. Both are tracked the same way.",
    ],
    facts: [
      { label: "Mode", value: "Motorbike or van, depending on size" },
      { label: "Coverage", value: "Cities with an active local route" },
      { label: "Service levels", value: "Express and Standard" },
      { label: "Proof of delivery", value: "One-time code, signature or photo" },
      { label: "Cut-off time for same-day", value: "[PLACEHOLDER: same-day booking cut-off time]", placeholder: true },
    ],
    image: SERVICE_IMAGES.handoff,
  },
  audiences: [
    {
      icon: "store",
      title: "Online and Instagram sellers",
      body: "Get orders to customers across town quickly, with tracking you can share.",
    },
    {
      icon: "briefcase",
      title: "Offices and professionals",
      body: "Documents, cheques and contracts delivered and signed for.",
    },
    {
      icon: "shopping-bag",
      title: "Shops and restaurants",
      body: "Deliveries to customers without hiring and managing your own riders.",
    },
    {
      icon: "user",
      title: "Everyday senders",
      body: "Gifts, forgotten items and anything you would rather not deliver yourself.",
    },
  ],
  features: [
    {
      icon: "route",
      title: "Live rider location",
      body: "Follow your rider on the map while they are on the job. Location updates while the rider's app is open.",
    },
    {
      icon: "shield-check",
      title: "Verified riders",
      body: "ID, licence and vehicle checked. JMS staff approve every rider before their first job.",
    },
    {
      icon: "camera",
      title: "Proof of delivery",
      body: "Delivery is confirmed with a one-time code from the receiver, a signature or a photo.",
    },
    {
      icon: "bell",
      title: "Updates for both sides",
      body: "Sender and receiver get SMS, email or push updates at pickup, on the way and on delivery.",
    },
    {
      icon: "wallet",
      title: "Pay your way",
      body: "Pay online at booking. Business accounts can pay from a wallet.",
    },
    {
      icon: "receipt",
      title: "Price before you book",
      body: "See the exact price for Express and Standard before you confirm.",
    },
  ],
  stepsTitle: "Across town in four moves.",
  steps: [
    {
      icon: "map-pin",
      where: "On your phone",
      title: "Enter the addresses",
      body: "Choose your city as both pickup and destination, then add the parcel size and weight.",
    },
    {
      icon: "clock",
      where: "At checkout",
      title: "Pick a service level",
      body: "Express for priority, Standard for value. The price and delivery window are shown up front.",
    },
    {
      icon: "bike",
      where: "At the pickup",
      title: "A rider collects",
      body: "A verified rider is assigned and comes to the pickup address. You get a notification when the parcel is collected.",
    },
    {
      icon: "shield-check",
      where: "At their door",
      title: "Delivered and confirmed",
      body: "The receiver gives a one-time code or signs. You get proof of delivery straight away.",
    },
  ],
  network: {
    scope: { kind: "same_city" },
    intro:
      "Local Delivery is live in these cities today. We open new cities as riders are approved there. The window shows days from pickup to delivery.",
    comingSoon: {
      title: "Local Delivery is not live in any city yet.",
      body: "Tell us your city and we'll email you as soon as local delivery opens there.",
    },
  },
  pricing: {
    basis: [
      "Local Delivery is priced on chargeable weight: the higher of the actual weight and the volumetric weight. Most documents and small parcels are charged at the minimum price for the service level.",
      "The price is a base rate plus a weight charge and a fuel surcharge. There are no customs fees on local deliveries.",
    ],
    example: {
      originCityId: "calabar",
      destinationCityId: "calabar",
      tier: "express",
      parcel: { actualKg: 1, lengthCm: 25, widthCm: 20, heightCm: 10 },
      label: "A 1 kg parcel (25 × 20 × 10 cm), Express, within the same city",
    },
  },
  packaging: {
    do: [
      "Use a box or padded envelope that fits the rider's delivery box.",
      "Seal food and liquids in leak-proof containers.",
      "Write the receiver's phone number clearly on the parcel.",
      "Tell us if the item is fragile so the rider can handle it with care.",
    ],
    dont: [
      "Don't hand over open bags or loose items.",
      "Don't send cash or valuables.",
      "Don't book a motorbike delivery for items too big for a delivery box; choose a larger size so a van is assigned.",
    ],
  },
  restrictions: [
    "Items must fit safely on a motorbike or in a van.",
    "Illegal goods, weapons and drugs are never accepted.",
    "Cash and high-value jewellery are not accepted.",
    "Every item description is screened before payment.",
  ],
  related: ["nationwide-delivery", "ecommerce-fulfilment", "buy-and-ship"],
  faqs: [
    {
      question: "Which cities have Local Delivery?",
      answer:
        "The cities listed in the transit table on this page. We add cities as we approve riders there. If yours is not listed, register your interest and we'll tell you when it opens.",
    },
    {
      question: "Can I track the rider?",
      answer:
        "Yes. While the rider has the JMS app open on an active job, you see their location on your tracking page. Location does not update when the app is closed, so riders keep it open during deliveries.",
    },
    {
      question: "What if the receiver is not available?",
      answer:
        "The rider contacts the receiver and records a delivery attempt. You are notified straight away and can arrange a new delivery time with our support team.",
    },
    {
      question: "How does the receiver confirm delivery?",
      answer:
        "The receiver gets a one-time code by SMS and gives it to the rider. If they cannot, the rider takes a signature or a photo as proof.",
    },
  ],
  cta: {
    title: "Sending across town? A rider is ready.",
    body: "Get a local delivery price, book and follow your rider on the map.",
  },
};
