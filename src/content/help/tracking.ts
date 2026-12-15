import type { HelpArticle } from "@/lib/help/types";

export const TRACKING_ARTICLES: HelpArticle[] = [
  {
    slug: "how-to-track-a-shipment",
    category: "tracking",
    title: "How to track a shipment",
    excerpt: "Find your JMS tracking ID, track it on the website or the app, and see more detail when you sign in.",
    keywords: ["where is my parcel", "track parcel", "tracking number", "JMS-NG", "status", "find my package"],
    updatedAt: "2026-12-13",
    popular: true,
    sections: [
      {
        id: "tracking-id",
        heading: "Your tracking ID",
        body: [
          "Every JMS shipment gets one tracking ID when it is booked, and it never changes. It has four parts:",
          {
            list: [
              "JMS, then the two-letter code of the origin country, then the destination country, then a six-digit number.",
              "International example: JMS-NG-GH-000125 (Nigeria to Ghana).",
              "Domestic example: JMS-NG-NG-000431 (within Nigeria).",
            ],
          },
          "You will find it in your booking confirmation email and SMS, on the shipping label and in your account.",
        ],
      },
      {
        id: "where",
        heading: "Where to track",
        body: [
          {
            list: [
              "On the Track page: type or paste the ID. Spaces and lower-case letters are fine.",
              "In the JMS app: scan the QR code or barcode on the label with your camera.",
              "In your account: every shipment you sent or are receiving is listed with its live status.",
            ],
          },
        ],
      },
      {
        id: "public-vs-signed-in",
        heading: "What you see with and without signing in",
        body: [
          "Anyone with the tracking ID can see the current status, the last event, a city-level timeline and the estimated delivery date. This keeps addresses and phone numbers private.",
          "Signed in as the sender, the receiver or the business that booked it, you also see the full addresses, the rider's contact details on the day of delivery and the proof of delivery.",
        ],
      },
      {
        id: "not-found",
        heading: "If your tracking ID is not found",
        body: [
          {
            list: [
              "Check the format: JMS, two letters, two letters, six digits.",
              "Check for mix-ups between the letter O and the number 0.",
              "A brand-new booking shows up as soon as payment is confirmed. If you have just paid, wait a minute and try again.",
            ],
          },
          "Still nothing? Contact support with your payment reference and we will find it.",
        ],
      },
    ],
  },
  {
    slug: "tracking-stages-explained",
    category: "tracking",
    title: "The 8 tracking stages explained",
    excerpt:
      "From Booked to Delivered: what each milestone means, and which one only applies to international shipments.",
    keywords: ["milestones", "status meaning", "in transit", "out for delivery", "hub", "export cleared"],
    updatedAt: "2026-12-13",
    popular: true,
    sections: [
      {
        id: "milestones",
        heading: "The milestones in order",
        body: [
          {
            ordered: [
              "Booked: your shipment is booked and paid, and the tracking ID has been issued.",
              "Collected: we have your parcel. It was picked up or dropped off at a JMS office.",
              "At origin hub: checked in, weighed and scanned at the origin hub.",
              "Export cleared: export customs formalities are complete. International shipments only.",
              "In transit: moving between cities or countries by air, road or sea.",
              "At destination hub: arrived at the destination hub, including import customs where needed.",
              "Out for delivery: a rider is on the way. Have your delivery code ready.",
              "Delivered: delivered, with proof of delivery.",
            ],
          },
          "Domestic shipments skip Export cleared, so they pass through seven milestones.",
        ],
      },
      {
        id: "events",
        heading: "Events are never edited",
        body: [
          "Each milestone is recorded as an event with the time and place. Events are never changed or deleted. If something was recorded wrongly, a new correction event is added with the reason, so the history you see is always complete.",
        ],
      },
      {
        id: "timing",
        heading: "How long each stage takes",
        body: [
          "Transit times depend on the route and service you booked and are shown on your quote. Time at a hub or in customs varies with volumes and inspections.",
          { placeholder: "[PLACEHOLDER: typical hub dwell times per route, confirmed by JMS operations]" },
        ],
      },
    ],
  },
  {
    slug: "delivery-exceptions",
    category: "tracking",
    title: "Delivery attempted, on hold and other exceptions",
    excerpt:
      "What it means when your shipment shows On hold, Customs hold, Delivery attempted, Address issue, Damaged, Returned or Cancelled.",
    keywords: ["delay", "late", "failed delivery", "missed delivery", "held", "returned", "problem", "stuck"],
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "what",
        heading: "What an exception is",
        body: [
          "An exception is something that interrupts the normal journey. It can happen at any stage and it does not move the shipment forward. When it is resolved, the shipment carries on from where it was.",
        ],
      },
      {
        id: "list",
        heading: "Each exception explained",
        body: [
          {
            list: [
              "On hold: paused while we resolve an issue. We will contact you.",
              "Customs hold: held by customs. Documents or duties may be required.",
              "Delivery attempted: we tried to deliver but could not. We will try again or contact you.",
              "Address issue: we need help finding the delivery address.",
              "Damaged: damage was recorded and our claims team has been alerted.",
              "Returned to sender: the shipment is on its way back to the sender.",
              "Cancelled: the shipment was cancelled.",
            ],
          },
        ],
      },
      {
        id: "what-to-do",
        heading: "What you can do",
        body: [
          {
            list: [
              "Answer calls and messages from JMS and the rider. Most exceptions are cleared in one conversation.",
              "For an address issue, share a landmark or a map pin when we ask.",
              "For a customs hold, send the documents we request as soon as you can (see the Customs articles).",
              "For damage, keep the packaging and take photos, then follow the claims steps.",
            ],
          },
          {
            placeholder:
              "[PLACEHOLDER: number of delivery attempts before return, and any re-delivery or storage fees]",
          },
        ],
      },
    ],
  },
  {
    slug: "delivery-updates-and-notifications",
    category: "tracking",
    title: "Getting delivery updates by push, SMS and email",
    excerpt:
      "Choose how JMS tells you about each milestone, get SMS updates as a receiver, and turn on push on iPhone.",
    keywords: ["notifications", "alerts", "sms updates", "push", "email updates", "text message", "receiver"],
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "channels",
        heading: "Four ways to hear from us",
        body: [
          "Every milestone triggers a notification within seconds, sent by the channels you choose: in the app, push notification, SMS and email. Change your choices any time in your account's notification settings.",
        ],
      },
      {
        id: "receivers",
        heading: "Receivers without an account",
        body: [
          "If someone is sending you a parcel, open the tracking page for it and choose Get updates by SMS. We send a one-time code to confirm the number is yours, then text you at each milestone.",
        ],
      },
      {
        id: "push",
        heading: "Push notifications on Android, desktop and iPhone",
        body: [
          "On Android and desktop browsers, allow notifications when JMS asks.",
          "On iPhone and iPad, Apple only delivers push notifications to web apps that have been added to the Home Screen, on iOS 16.4 or later. Open the site in Safari, tap Share, then Add to Home Screen, open JMS from the new icon and allow notifications.",
        ],
      },
      {
        id: "delivery-code",
        heading: "Your delivery code",
        body: [
          "When a shipment is Out for delivery, the receiver gets a one-time delivery code. Give it to the rider only when you have the parcel in your hands. Never share it before.",
        ],
      },
    ],
  },
];
