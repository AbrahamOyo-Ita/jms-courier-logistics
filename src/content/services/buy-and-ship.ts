import { SERVICE_IMAGES, type ServiceContent } from "./types";

export const buyAndShip: ServiceContent = {
  slug: "buy-and-ship",
  name: "Buy & Ship",
  icon: "shopping-bag",
  summary: "Shop from stores abroad. We buy, receive and ship it to you.",
  meta: {
    title: "Buy & Ship: shop abroad, delivered home",
    description:
      "Shop from overseas online stores that don't ship to you. JMS can buy for you, combine your orders and deliver them to your door, tracked all the way.",
  },
  hero: {
    title: "Shop from stores abroad. We'll bring it home.",
    description:
      "Found something online that won't ship to you? With JMS Buy & Ship we buy it for you or receive your order, combine your parcels and deliver them to your door.",
    image: SERVICE_IMAGES.handoff,
  },
  overview: {
    title: "Overseas shopping without the stress of foreign cards and shipping.",
    paragraphs: [
      "Many international stores do not accept Nigerian or Ghanaian cards, or will not ship to West Africa. Buy & Ship solves both. Send us the product link and we can buy it for you, or shop yourself and send the order to a JMS receiving address.",
      "We check each order when it arrives, combine several orders into one shipment to save on cost, handle export and import paperwork, and deliver to your door or a JMS office.",
      "Buy & Ship is being set up. Fees, receiving addresses and supported countries will be published before launch. You can register your interest now.",
    ],
    facts: [
      { label: "What we do", value: "Buy for you, receive, consolidate, ship and deliver" },
      { label: "Status", value: "Launching soon" },
      { label: "Countries you can shop from", value: "[PLACEHOLDER: supported shopping countries]", placeholder: true },
      { label: "Receiving addresses", value: "[PLACEHOLDER: overseas receiving addresses]", placeholder: true },
      { label: "Free storage period", value: "[PLACEHOLDER: storage days before fees apply]", placeholder: true },
    ],
    image: SERVICE_IMAGES.phoneMap,
  },
  audiences: [
    {
      icon: "user",
      title: "Personal shoppers",
      body: "Clothes, gadgets, books and beauty products from stores that won't ship to you.",
    },
    {
      icon: "store",
      title: "Resellers and boutiques",
      body: "Buy stock from overseas suppliers and receive it in one combined shipment.",
    },
    {
      icon: "smartphone",
      title: "Tech buyers",
      body: "Phones, laptops and accessories, checked on arrival and shipped with care.",
    },
    {
      icon: "heart",
      title: "Diaspora families",
      body: "Relatives abroad can send purchases to a JMS address for delivery home.",
    },
  ],
  features: [
    {
      icon: "wallet",
      title: "We pay the store",
      body: "Pay JMS in naira or cedis and we pay the overseas store for you.",
    },
    {
      icon: "boxes",
      title: "Consolidation",
      body: "Several orders combined into one shipment, so you pay one shipping charge.",
    },
    {
      icon: "scan-line",
      title: "Checked on arrival",
      body: "Each order is logged and checked against what you ordered before it ships.",
    },
    {
      icon: "globe",
      title: "Customs paperwork",
      body: "We prepare export and import documents using the store receipts.",
    },
    {
      icon: "route",
      title: "Tracked to your door",
      body: "One JMS tracking ID from our receiving address to your doorstep.",
    },
    {
      icon: "receipt",
      title: "Every fee shown",
      body: "Item cost, service fee, shipping, duties and delivery are listed before you pay.",
    },
  ],
  stepsTitle: "From a shop abroad to your front door.",
  steps: [
    {
      icon: "link",
      where: "On your phone",
      title: "Send us the link or your order",
      body: "Share product links for us to buy, or shop yourself and use your JMS receiving address.",
    },
    {
      icon: "wallet",
      where: "At the store",
      title: "Pay and we buy",
      body: "For assisted purchases you pay JMS, and we place the order with the store.",
    },
    {
      icon: "boxes",
      where: "At our address",
      title: "We receive and combine",
      body: "Orders are received, checked and combined into one shipment when you are ready.",
    },
    {
      icon: "home",
      where: "At your door",
      title: "Ship and deliver",
      body: "The shipment flies or travels by road, clears customs and is delivered to your door.",
    },
  ],
  network: {
    scope: { kind: "none" },
    intro: "",
    comingSoon: {
      title: "Buy & Ship routes are being set up.",
      body: "Overseas receiving addresses and routes will be listed here at launch. Register your interest and we'll email you when Buy & Ship opens for your country.",
    },
  },
  pricing: {
    basis: [
      "A Buy & Ship order is made up of the item price you pay the store, a JMS purchase service fee for assisted buying, international shipping priced on chargeable weight, and duties and taxes set by customs.",
      "We will show every line before you pay. The delivery leg within Nigeria uses the same rates as our nationwide service, which you can price with the calculator below.",
    ],
    pendingFees: [
      { label: "Purchase service fee", detail: "[PLACEHOLDER: Buy & Ship service fee]" },
      { label: "International shipping rate", detail: "[PLACEHOLDER: Buy & Ship rate card per country]" },
      { label: "Consolidation fee", detail: "[PLACEHOLDER: consolidation fee, if any]" },
      { label: "Storage after the free period", detail: "[PLACEHOLDER: storage fee per day]" },
    ],
  },
  packaging: {
    do: [
      "Ask the store to pack items securely; we may repack to reduce size.",
      "Keep receipts and order confirmations: customs needs them.",
      "Use your full name and JMS customer reference on every order.",
    ],
    dont: [
      "Don't order items on the prohibited list; they cannot be shipped and may be returned at your cost.",
      "Don't under-declare values on receipts.",
      "Don't send orders without your customer reference; they may be delayed.",
    ],
  },
  restrictions: [
    "Prohibited and restricted items cannot be bought or shipped.",
    "Lithium batteries, perfumes and aerosols have airline limits.",
    "Some brands and products need import permits in Nigeria or Ghana.",
    "Counterfeit goods are never accepted.",
  ],
  related: ["air-express", "nationwide-delivery", "ecommerce-fulfilment"],
  faqs: [
    {
      question: "When will Buy & Ship launch?",
      answer:
        "We are setting up receiving addresses and partners now. Register your interest on this page and we'll email you at launch.",
    },
    {
      question: "Which countries can I shop from?",
      answer:
        "The list of supported countries will be published before launch. Tell us where you want to shop when you register your interest.",
    },
    {
      question: "Do I pay customs duties?",
      answer:
        "Yes. Duties and taxes are set by customs in the destination country and are not part of the JMS service fee. We show the expected amount before your shipment leaves.",
    },
    {
      question: "Can you combine orders from different stores?",
      answer: "Yes. Consolidation is part of the service, so several orders can travel as one shipment.",
    },
  ],
  cta: {
    title: "Want to shop abroad? Be first in line.",
    body: "Register your interest and we'll tell you as soon as Buy & Ship opens.",
  },
};
