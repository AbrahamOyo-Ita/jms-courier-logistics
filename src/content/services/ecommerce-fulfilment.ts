import { SERVICE_IMAGES, type ServiceContent } from "./types";

export const ecommerceFulfilment: ServiceContent = {
  slug: "ecommerce-fulfilment",
  name: "E-commerce Fulfilment",
  icon: "warehouse",
  summary: "We store your stock, pack your orders and deliver them.",
  meta: {
    title: "E-commerce Fulfilment: store, pack and ship",
    description:
      "Let JMS store your stock, pick and pack your orders and deliver them to customers, with returns handled. Built for online sellers and growing brands.",
  },
  hero: {
    title: "You sell. We store, pack and deliver.",
    description:
      "JMS E-commerce Fulfilment keeps your stock in our warehouse, packs each order as it comes in and delivers it to your customer, so you can spend your time selling.",
    image: SERVICE_IMAGES.warehouse,
  },
  overview: {
    title: "Your warehouse and delivery team, without the overhead.",
    paragraphs: [
      "Running an online store means packing orders late at night, chasing riders and answering 'where is my order?' messages. Fulfilment hands that work to JMS.",
      "You send your stock to a JMS warehouse. When a customer orders, we pick the items, pack them, print the label and hand the parcel straight into our delivery network, locally, nationwide or across borders.",
      "Fulfilment is being set up. Warehouse locations, storage fees and integration options will be confirmed before launch. Register your interest to be part of the first group of merchants.",
    ],
    facts: [
      { label: "What we do", value: "Receive stock, store, pick, pack, deliver, handle returns" },
      { label: "Status", value: "Launching soon" },
      { label: "Warehouse locations", value: "[PLACEHOLDER: fulfilment warehouse locations]", placeholder: true },
      { label: "Store integrations", value: "REST API and CSV upload; Shopify and WooCommerce coming soon" },
      { label: "Minimum monthly orders", value: "[PLACEHOLDER: minimum order volume, if any]", placeholder: true },
    ],
    image: SERVICE_IMAGES.scanning,
  },
  audiences: [
    {
      icon: "store",
      title: "Online stores",
      body: "Shops on Instagram, WhatsApp, Jumia, Shopify or their own website.",
    },
    {
      icon: "shirt",
      title: "Fashion and beauty brands",
      body: "Many small orders a day, each packed neatly and delivered fast.",
    },
    {
      icon: "smartphone",
      title: "Electronics and gadgets",
      body: "Higher-value items stored securely and sent with proof of delivery.",
    },
    {
      icon: "globe",
      title: "Brands selling into Nigeria",
      body: "Overseas and regional sellers who need stock close to their customers.",
    },
  ],
  features: [
    {
      icon: "warehouse",
      title: "Storage",
      body: "Your stock is received, counted and stored on shelves assigned to your business.",
    },
    {
      icon: "package",
      title: "Pick and pack",
      body: "Orders are picked, packed with your inserts if you supply them, and labelled.",
    },
    {
      icon: "truck",
      title: "Straight into delivery",
      body: "Packed orders go directly into JMS local, nationwide and international delivery.",
    },
    {
      icon: "undo",
      title: "Returns",
      body: "Returned items are checked and put back into stock or set aside, as you choose.",
    },
    {
      icon: "boxes",
      title: "Stock visibility",
      body: "See stock levels, orders and deliveries in your business dashboard.",
    },
    {
      icon: "wallet",
      title: "One wallet",
      body: "Pay fulfilment and delivery charges from one business wallet with clear statements.",
    },
  ],
  stepsTitle: "You sell. We store, pack and deliver.",
  steps: [
    {
      icon: "building",
      where: "On our website",
      title: "Open a business account",
      body: "Sign up as a business and tell us about your products and order volumes.",
    },
    {
      icon: "warehouse",
      where: "Our warehouse",
      title: "Send your stock",
      body: "Deliver stock to the JMS warehouse. We count it and confirm what was received.",
    },
    {
      icon: "package",
      where: "Your dashboard",
      title: "Orders come in",
      body: "Orders arrive by dashboard, CSV upload or API. We pick, pack and label them.",
    },
    {
      icon: "truck",
      where: "At their door",
      title: "Delivered and reported",
      body: "Parcels are delivered with proof of delivery, and you see every order in your dashboard.",
    },
  ],
  network: {
    scope: { kind: "none" },
    intro: "",
    comingSoon: {
      title: "Fulfilment is being set up.",
      body: "Delivery for fulfilled orders uses our live local, nationwide and international routes. Register your interest and we'll contact you when warehouse space opens.",
    },
  },
  pricing: {
    basis: [
      "Fulfilment is charged in three parts: storage for the space your stock takes, a pick-and-pack fee per order, and delivery priced by our normal rate cards for the route.",
      "Delivery is priced the same way as any JMS shipment, which you can try with the calculator below.",
    ],
    pendingFees: [
      { label: "Storage", detail: "[PLACEHOLDER: storage fee per shelf or pallet per month]" },
      { label: "Pick and pack", detail: "[PLACEHOLDER: fee per order and per extra item]" },
      { label: "Receiving stock", detail: "[PLACEHOLDER: inbound receiving fee, if any]" },
      { label: "Returns handling", detail: "[PLACEHOLDER: returns fee per item]" },
    ],
  },
  packaging: {
    do: [
      "Label each product with a barcode or SKU before sending stock.",
      "Send stock in sealed cartons with a packing list.",
      "Tell us which items are fragile or need special packing.",
      "Supply branded boxes or inserts if you want them used.",
    ],
    dont: [
      "Don't mix different products in one unlabelled carton.",
      "Don't send expired or damaged stock.",
      "Don't send items on the prohibited list.",
    ],
  },
  restrictions: [
    "Prohibited and dangerous goods cannot be stored.",
    "Perishable and temperature-controlled goods are not supported.",
    "Regulated products (medicines, some cosmetics) need valid approvals.",
    "Stock must be legally owned and correctly described.",
  ],
  related: ["local-delivery", "nationwide-delivery", "buy-and-ship"],
  faqs: [
    {
      question: "When can I start?",
      answer:
        "Fulfilment is being set up. Register your interest and we'll contact you when warehouse space is available.",
    },
    {
      question: "Can I connect my online store?",
      answer:
        "Our REST API lets you send orders from your own system. Shopify and WooCommerce plugins are coming soon. You can also upload orders by CSV.",
    },
    {
      question: "How are deliveries priced?",
      answer:
        "Exactly like any JMS shipment: by route, service level and chargeable weight. Use the calculator on this page to see current prices.",
    },
    {
      question: "Do you handle returns?",
      answer:
        "Yes. Returns come back to the warehouse, are checked, and either go back into stock or are set aside for you.",
    },
  ],
  cta: {
    title: "Ready to stop packing at midnight?",
    body: "Open a business account and register for fulfilment. We'll be in touch when space opens.",
  },
};
