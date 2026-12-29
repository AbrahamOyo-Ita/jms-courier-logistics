import type { BlogArticle } from "./types";

export const buyAndShipGuide: BlogArticle = {
  slug: "buy-and-ship-guide",
  intro:
    "Found something you want from a store abroad that will not deliver to Nigeria, or will not take your card? Buy & Ship is JMS's assisted shopping service: you send us the link, we buy the item for you and ship it to your door with one tracking ID.",
  takeaways: [
    "Send a product link, and JMS quotes the full cost before you pay anything.",
    "The quote covers the item, our service fee, shipping and an estimate of duties.",
    "You can follow every step, from purchased to delivered.",
    "The same prohibited and restricted items rules apply as for any shipment.",
  ],
  sections: [
    {
      id: "what-it-is",
      heading: "What Buy & Ship is",
      body: [
        "Many overseas stores do not ship to Nigeria, charge very high delivery fees or decline Nigerian cards. Buy & Ship solves both problems. JMS buys the item on your behalf, receives it at a JMS hub, checks it and ships it to you.",
        "You deal with one company, pay in one place and track one shipment.",
        "Tell us the store and the item you want, and we confirm whether we can buy and ship it before you pay anything.",
      ],
    },
    {
      id: "how-it-works",
      heading: "How it works, step by step",
      body: [
        {
          ordered: [
            "Request: paste the product link, describe the item (size, colour, model), set the quantity and choose your delivery address.",
            "Quote: JMS checks the item and sends you a full quote.",
            "Pay: accept the quote and pay. Nothing is bought until you do.",
            "Purchase: JMS buys the item from the store.",
            "Received at hub: the item arrives at a JMS hub, where it is checked and weighed.",
            "Shipped: it starts its journey to you with a JMS tracking ID.",
            "Delivered: a rider brings it to your door, with proof of delivery.",
          ],
        },
        "You can see your request move through each of these steps in your JMS account.",
      ],
    },
    {
      id: "what-the-quote-includes",
      heading: "What the quote includes",
      body: [
        "Every Buy & Ship quote is broken down so you can see where your money goes:",
        {
          list: [
            "Item cost: the store price, including any store delivery to our hub and sales tax charged by the store.",
            "Service fee: JMS's fee for buying and handling the item.",
            "Shipping: worked out from the chargeable weight, like any JMS shipment.",
            "Duties estimate: our estimate of import duties and taxes, which customs may adjust.",
          ],
        },
        "Every quote lists each fee before you pay, so you know the full cost up front.",
        "Your quote shows the currency you will pay in.",
      ],
    },
    {
      id: "good-requests",
      heading: "Making a good request",
      body: [
        "The more precise your request, the faster we can quote and the less chance of getting the wrong item.",
        {
          list: [
            "Use the link to the exact product page, not a search results page.",
            "Give the size, colour, model or storage option exactly as the store lists them.",
            "Mention if you will accept a similar item if yours is out of stock, or if you want us to cancel.",
            "Check the store's own return policy before you order.",
          ],
        },
      ],
    },
    {
      id: "what-you-cannot-buy",
      heading: "What we cannot buy for you",
      body: [
        "Buy & Ship items are screened against the same prohibited and restricted items list as every other shipment. We cannot buy weapons, illegal drugs, counterfeit goods, flammable products or anything else on the prohibited list.",
        "Restricted items such as perfumes, power banks, medicines or alcohol may be possible on some routes, with review. We will tell you in the quote.",
      ],
    },
    {
      id: "weight-and-size",
      heading: "Weight, size and your shipping cost",
      body: [
        "Shipping is priced on the chargeable weight: the greater of the actual weight and the volumetric weight of the packed item. Large but light items, like a pushchair or a gaming chair, can cost more to ship than their weight suggests.",
        "When the item reaches our hub, we weigh and measure it. If it differs from the estimate in your quote, we will contact you before it ships.",
        "If the price changes after weighing, you see the new amount before anything more is charged.",
      ],
    },
    {
      id: "returns-and-problems",
      heading: "Returns and problems",
      body: [
        "If an item arrives at our hub damaged or different from what you ordered, we will tell you and help you take it up with the store before it ships.",
        "Once an item is on its way to you, our normal claims policy applies to loss or damage in transit.",
        "For a return or refund on a Buy & Ship order, contact support with your order details and we will help.",
      ],
    },
    {
      id: "is-it-for-you",
      heading: "Is Buy & Ship right for you?",
      body: [
        "Buy & Ship makes sense when a store will not deliver to you or will not accept your payment, or when you want one clear price and one tracking ID instead of dealing with several companies.",
        "If the seller already ships to Nigeria at a fair price, buying directly may be simpler. If you have bought the item yourself and need it shipped, a regular JMS international shipment may be all you need.",
      ],
    },
  ],
  tools: [
    {
      href: "/services/buy-and-ship",
      label: "Buy & Ship service",
      body: "How the service works and how to start a request.",
    },
    {
      href: "/blog/volumetric-weight-explained",
      label: "Volumetric weight",
      body: "Why bulky items cost more to ship.",
    },
    { href: "/legal/prohibited-items", label: "Prohibited items", body: "What we can and cannot buy for you." },
  ],
};
