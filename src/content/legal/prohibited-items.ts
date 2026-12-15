import type { LegalDoc } from "./types";
import { contactLine } from "./shared";

/** Prose around the live list on /legal/prohibited-items (the list itself comes from the repository). */
export const prohibitedItems: LegalDoc = {
  slug: "prohibited-items",
  name: "Prohibited items",
  title: "Prohibited and restricted items",
  highlight: ["restricted"],
  description:
    "What JMS cannot carry, what needs review first, and how screening works on every booking. Search the list or check an item before you book.",
  summary:
    "For the safety of our riders, partners, customers and the public, some goods cannot be sent at all and others need checks first. Every item description is screened against this list before payment.",
  image: {
    src: "/images/hero/sunset-cargo-apron-operations.jpg",
    alt: "Air cargo being moved on an airport apron at sunset",
  },
  sections: [
    {
      id: "how-screening-works",
      heading: "How screening works",
      body: [
        "When you book, every item description is checked against this list before you pay. The check looks for whole words and common plurals, ignoring capitals and punctuation.",
        {
          list: [
            "Prohibited match: the booking is blocked. Remove the item to continue.",
            "Restricted match: the booking is flagged and JMS staff review it before the shipment is accepted. We may ask for documents or suggest another service.",
            "No match: the booking continues. Our team can still refuse a parcel at check-in if the contents do not match the description.",
          ],
        },
        "The checker on this page runs the same rules, so you can test a description before you book.",
      ],
    },
    {
      id: "prohibited-vs-restricted",
      heading: "Prohibited or restricted: the difference",
      body: [
        "Prohibited items are never accepted, on any route or service. They are illegal, dangerous in transport, or cannot be carried safely in our network.",
        "Restricted items may be accepted on some routes, by some services, in limited quantities or with extra paperwork such as a permit, a prescription or proof of ownership. Air services are usually stricter than road.",
      ],
    },
    {
      id: "route-rules",
      heading: "Route and country rules",
      body: [
        "Each route can add its own rules on top of this list, because countries restrict different goods. A restricted item that is fine within Nigeria may not be allowed into another country.",
        { placeholder: "[PLACEHOLDER: country-specific prohibited and restricted items for each international route]" },
      ],
    },
    {
      id: "describe-accurately",
      heading: "Describe items accurately",
      body: [
        'Screening only works if descriptions are honest. Describe what is actually in the box, for example "2 bottles of perfume, 100 ml each" rather than "gift". Mis-describing goods to avoid screening breaks our terms, and shipments may be held, returned or reported.',
      ],
    },
    {
      id: "if-we-find-something",
      heading: "If we find a prohibited item",
      body: [
        "If a prohibited item is found at check-in, in transit or by customs, the shipment will be held. Depending on the item, we may return it to the sender at their cost, dispose of it safely, or hand it to the authorities. Illegal goods are reported where the law requires it.",
        "Charges already paid may not be refunded, and the sender is responsible for any fines or costs caused.",
      ],
    },
    {
      id: "not-sure",
      heading: "Not sure about an item?",
      body: [`Ask us before you book and we will check it for your route. ${contactLine}`],
    },
  ],
};
