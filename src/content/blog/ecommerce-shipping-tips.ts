import type { BlogArticle } from "./types";

export const ecommerceShippingTips: BlogArticle = {
  slug: "ecommerce-shipping-tips",
  intro:
    "For an online store, delivery is part of the product. A customer who waits too long, cannot reach the rider or receives a crushed box remembers it. These tips help Nigerian and West African online sellers ship faster, spend less and get fewer complaints.",
  takeaways: [
    "Clear product weights and box sizes give you accurate shipping prices at checkout.",
    "Good addresses with landmarks and working phone numbers prevent most failed deliveries.",
    "Share the tracking link with every customer so they stop calling you for updates.",
    "Standard box sizes save time, money and mistakes.",
    "A JMS business account brings team access, billing and history in one place.",
  ],
  sections: [
    {
      id: "know-your-numbers",
      heading: "Know your weights and box sizes",
      body: [
        "Shipping prices are based on the chargeable weight: the greater of a parcel's actual weight and its volumetric weight. Guessing leads to either overcharging customers or losing money on every order.",
        {
          list: [
            "Weigh each product in its packaging and save the weight in your product list.",
            "Pick two or three standard box sizes that fit most of your orders.",
            "Record the dimensions of each box so you can quote accurately before you pack.",
          ],
        },
      ],
    },
    {
      id: "pack-for-the-journey",
      heading: "Pack for the journey, not the shelf",
      body: [
        "Retail packaging is designed to look good, not to survive transport. Put boxed products inside a shipping box with padding, seal liquids in bags and wrap anything fragile on its own.",
        "Use the smallest box that protects the product. You pay less, and the parcel is less likely to be crushed under heavier boxes.",
        "Add a packing slip inside with the order number and your contact details. It helps if the outer label is damaged and makes returns easier.",
      ],
    },
    {
      id: "addresses",
      heading: "Collect addresses that riders can find",
      body: [
        "Failed deliveries are expensive: a second attempt, an annoyed customer and sometimes a return. Most failures come down to the address or the phone number.",
        {
          list: [
            "Ask for a nearest landmark as well as the street address.",
            "Ask for a phone number the customer will answer on delivery day, and check it has the right number of digits.",
            'Confirm the city and state from a list instead of free text, so "PH" and "Port Harcourt" are the same place.',
            "Ask whether someone else can receive the parcel if the customer is out.",
          ],
        },
      ],
    },
    {
      id: "set-expectations",
      heading: "Set delivery expectations at checkout",
      body: [
        "Customers are more patient when they know what to expect. Show the delivery window for their city at checkout, based on the service you use, and say when you dispatch orders.",
        "Be honest about cut-off times. If orders after a certain hour ship the next working day, say so on the product page.",
        "Offer a faster option for customers who will pay for it, and a cheaper one for those who can wait.",
      ],
    },
    {
      id: "share-tracking",
      heading: "Share tracking with every customer",
      body: [
        "Every JMS shipment has one tracking ID from booking to delivery. Send it to your customer as soon as the order is booked.",
        "Customers can follow each milestone on the JMS tracking page without calling you. Deliveries are confirmed with a one-time code, a signature or a photo, so you have proof if a customer says nothing arrived.",
      ],
    },
    {
      id: "screen-your-catalogue",
      heading: "Check your catalogue against the prohibited list",
      body: [
        "Every item description is screened against JMS's prohibited and restricted items list before payment. It is far easier to check your catalogue once than to have orders held.",
        "Watch for products that are often restricted: perfumes and body sprays, power banks and loose batteries, medicines and supplements, and alcohol. Some are allowed on certain routes with review; some are not allowed at all.",
        'Use clear, specific item descriptions on every shipment. "Ladies\' leather handbag" clears faster than "accessories".',
      ],
    },
    {
      id: "returns",
      heading: "Plan for returns",
      body: [
        "Returns are part of selling online. Decide your policy before you need it, publish it and make it easy to follow.",
        {
          list: [
            "Say how many days customers have to return an item and in what condition.",
            "Decide who pays return shipping, and when.",
            "Keep photos of high-value items before dispatch.",
            "Inspect returns as soon as they arrive.",
          ],
        },
        "If a parcel is lost or damaged in transit, JMS's claims process applies. Keep your packing photos and declared values; they make claims faster.",
      ],
    },
    {
      id: "scale-with-a-business-account",
      heading: "Scale up with a business account",
      body: [
        "Once you ship regularly, a JMS business account keeps everything in one place: shipments, invoices and team members with their own permissions for creating shipments, viewing billing and managing the team.",
        "Developers can connect a store or order system to JMS through our API to create shipments and fetch tracking automatically.",
        "Ask our business team about account pricing and volume rates for the order levels you expect.",
        "If your customers prefer to pay on delivery, ask our business team what is available on your routes.",
      ],
    },
  ],
  tools: [
    { href: "/business", label: "Business solutions", body: "Accounts, billing and tools for regular shippers." },
    {
      href: "/services/ecommerce-fulfilment",
      label: "E-commerce fulfilment",
      body: "Storage, packing and delivery for online stores.",
    },
    { href: "/business/developers", label: "API and integrations", body: "Connect your store to JMS." },
  ],
};
