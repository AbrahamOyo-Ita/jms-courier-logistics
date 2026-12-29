import { TIER_META } from "@/lib/network/types";
import type { LegalDoc } from "./types";
import { contactLine } from "./shared";

const divisors = (["express", "standard", "air_express", "road"] as const)
  .map((t) => `${TIER_META[t].label}: length × width × height in cm ÷ ${TIER_META[t].volumetricDivisor}`)
  .concat(`${TIER_META.sea.label}: priced per cubic metre (CBM)`);

export const shippingPolicy: LegalDoc = {
  slug: "shipping-policy",
  name: "Shipping policy",
  title: "Shipping policy",
  description:
    "How JMS services, coverage, pricing, collection, transit times, customs, delivery attempts, returns and cancellations work.",
  summary:
    "This policy explains how we move your shipment from booking to delivery: which routes we serve, how prices and transit times are worked out, what happens at delivery, and what to do if plans change.",
  image: {
    src: "/images/hero/golden-hour-delivery-ride.jpg",
    alt: "A JMS dispatch rider on a delivery at golden hour",
  },
  sections: [
    {
      id: "services-and-coverage",
      heading: "Services and coverage",
      body: [
        "JMS moves documents, parcels and cargo by road, air and sea: locally, across Nigeria and internationally.",
        {
          list: Object.values(TIER_META).map((t) => `${t.label}: ${t.description}`),
        },
        "We only accept bookings on active routes. Each route has its own prices, transit times, customs requirements and item rules. If a route is not open yet, you can ask to be notified when it opens.",
      ],
    },
    {
      id: "pricing",
      heading: "How prices are worked out",
      body: [
        "Every quote shows each charge before you pay: a base rate for the route and service, the chargeable weight times the rate per kilogram (or per cubic metre for sea), a fuel surcharge, a customs handling fee for international shipments, and any extras such as cover. A minimum charge applies to small shipments.",
        "Chargeable weight is the greater of actual weight and volumetric weight. Volumetric weight by service:",
        { list: divisors },
        "Parcels are weighed and measured at check-in.",
        { placeholder: "[PLACEHOLDER: policy when checked-in size or weight differs from the booking]" },
      ],
    },
    {
      id: "collection-and-drop-off",
      heading: "Collection and drop-off",
      body: [
        "You can book a pickup from your address or drop your parcel at a JMS office. Have the parcel packed, sealed and labelled before the rider arrives. Riders may refuse a parcel that is unsafe, unpacked or does not match the booking.",
        { placeholder: "[PLACEHOLDER: pickup windows, cut-off times and office opening hours]" },
      ],
    },
    {
      id: "transit-times",
      heading: "Transit times",
      body: [
        "Transit times are shown for your exact route and service at booking. They are estimates in working days from collection, not guarantees, unless a service says otherwise.",
        "Weather, customs, security checks, public holidays, road conditions and other events outside our control can cause delays. We will keep your tracking up to date and contact you if there is a problem.",
      ],
    },
    {
      id: "tracking",
      heading: "Tracking and notifications",
      body: [
        "Every shipment receives one tracking ID at booking, in the format JMS-{origin country}-{destination country}-{number}, for example JMS-NG-GH-000125. Every scan and status change is recorded as a new event and never edited.",
        "You can choose to receive updates in the app, by push notification, SMS and email.",
      ],
    },
    {
      id: "international-and-customs",
      heading: "International shipments and customs",
      body: [
        "International shipments need a commercial invoice, which we generate from your booking. Describe each item specifically and declare its true value.",
        "Customs may inspect, hold or refuse goods. Duties and taxes are set by the authorities, and a shipment may be held until they are paid.",
        {
          placeholder:
            "[PLACEHOLDER: who pays duties and taxes by default on each international route, and how they are collected]",
        },
      ],
    },
    {
      id: "delivery",
      heading: "Delivery",
      body: [
        "We deliver to the address on the booking. The rider may call the receiver when nearby. Delivery is confirmed with a one-time code, a signature or a photo, and the proof of delivery is saved with the shipment.",
        "If nobody is available, the rider records a delivery attempt and we will try again or contact you to arrange another time or collection from an office.",
        {
          placeholder:
            "[PLACEHOLDER: number of delivery attempts, holding period for unclaimed parcels and any storage or redelivery fees]",
        },
      ],
    },
    {
      id: "address-changes",
      heading: "Changing the address",
      body: [
        "Contact support as early as possible if the delivery address needs to change. We will tell you if the change is possible and whether the price changes. For security, some changes can only be requested by the sender.",
      ],
    },
    {
      id: "returns-to-sender",
      heading: "Returns to sender",
      body: [
        "A shipment may be returned to the sender if it cannot be delivered after the agreed attempts, is refused by the receiver, cannot clear customs or contains goods we cannot carry. Return shipping may be charged.",
      ],
    },
    {
      id: "cancellations",
      heading: "Cancellations and refunds",
      body: [
        "You can cancel a booking before it is collected or dropped off from your account. Once a shipment is in our network, cancellation may not be possible, or charges may apply for the part of the journey already completed.",
        { placeholder: "[PLACEHOLDER: cancellation fees and refund timelines]" },
      ],
    },
    {
      id: "contact",
      heading: "Contact us",
      body: [`Questions about a shipment? Have your tracking ID ready. ${contactLine}`],
    },
  ],
};
