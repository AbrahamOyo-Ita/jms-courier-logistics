import { EXCEPTIONS, MILESTONES, STATUS_META } from "@/lib/tracking/statuses";
import { formatTrackingId } from "@/lib/tracking/tracking-id";
import type { BlogArticle } from "./types";

const international = formatTrackingId("NG", "GH", 125);
const domestic = formatTrackingId("NG", "NG", 431);

export const howToTrackAParcel: BlogArticle = {
  slug: "how-to-track-a-parcel",
  intro:
    "Every JMS shipment gets one tracking ID the moment it is booked, and that ID follows it all the way to the doorstep, across towns, states and borders. Here is how to read it, where to use it and what each update means.",
  takeaways: [
    `Your tracking ID looks like ${international}: JMS, origin country, destination country, number.`,
    `There are ${MILESTONES.length} milestones from Booked to Delivered. Domestic parcels skip customs.`,
    "Tracking history is never edited. Corrections appear as new updates with a reason.",
    "Turn on notifications to get updates by push, SMS or email as they happen.",
  ],
  sections: [
    {
      id: "your-tracking-id",
      heading: "Your tracking ID",
      body: [
        `A JMS tracking ID has four parts, for example ${international}:`,
        {
          list: [
            "JMS: every JMS shipment starts with this.",
            "NG: the country the shipment starts in (two-letter country code).",
            "GH: the country it is going to.",
            "000125: the shipment's number.",
          ],
        },
        `A parcel that stays inside Nigeria has the same country twice, like ${domestic}. The ID is issued once, at booking, and never changes, even if your parcel is handed between vehicles, hubs or partners.`,
        "You will find it in your booking confirmation email and SMS, on your shipping label and in your JMS account.",
      ],
    },
    {
      id: "where-to-track",
      heading: "Where to track",
      body: [
        {
          list: [
            "On the website: enter the ID on the Track page. You can type it in lower case or leave out the dashes.",
            "In your account: every shipment you sent or are expecting is listed with its full history.",
            "From the label: the ID is printed on your shipping label next to the barcode.",
          ],
        },
        "The public tracking page shows the status and key dates but hides personal details like addresses and phone numbers. Sign in to see everything about your own shipments.",
      ],
    },
    {
      id: "milestones",
      heading: `The ${MILESTONES.length} milestones`,
      body: [
        "Every shipment moves through the same milestones, in order:",
        { ordered: MILESTONES.map((m) => `${STATUS_META[m].label}: ${STATUS_META[m].description}`) },
        `${STATUS_META.export_cleared.label} only applies to international shipments. A parcel from Lagos to Abuja goes straight from the origin hub to in transit.`,
      ],
    },
    {
      id: "exceptions",
      heading: "When something needs attention",
      body: [
        "Sometimes a shipment needs help along the way. These updates do not move it forward; they tell you what is happening and what, if anything, you need to do.",
        { list: EXCEPTIONS.map((e) => `${STATUS_META[e].label}: ${STATUS_META[e].description}`) },
        "If you see one of these, check your messages from JMS first. Most can be cleared quickly with a phone call, a corrected address or a missing document.",
      ],
    },
    {
      id: "history-never-changes",
      heading: "Why tracking history never changes",
      body: [
        "Every scan and status change is saved as a new event with the time and place. Nobody, including JMS staff, can edit or delete an event. If a mistake is made, a correction is added as a new event with the reason.",
        "That means the history you see is the real record of your parcel's journey. It is also what our support and claims teams look at when they help you.",
      ],
    },
    {
      id: "notifications",
      heading: "Get updates without checking",
      body: [
        "Each milestone can send you an update in the app, by push notification, by SMS and by email. Choose which channels you want in your account settings.",
        {
          note: "On iPhone and iPad, push notifications only work after you add JMS to your Home Screen: open the site in Safari, tap Share, then Add to Home Screen. On Android and desktop you can allow notifications straight from the browser.",
          title: "iPhone users",
        },
      ],
    },
    {
      id: "delivery-day",
      heading: "On delivery day",
      body: [
        "When your parcel is out for delivery, a JMS rider is on the way. Keep your phone close: the rider may call when nearby.",
        "Have your delivery code ready. Deliveries are confirmed with a one-time code, a signature or a photo, and the proof of delivery is saved with the shipment.",
      ],
    },
    {
      id: "no-update",
      heading: "No update for a while?",
      body: [
        "Long trips by road or sea can go a day or more between scans, because a parcel is only scanned when it is handed over or reaches a hub. That is normal.",
        "If your parcel has passed its expected delivery window, or an exception has not been cleared, contact support with your tracking ID. Our team sees the same history you do.",
        "You can reach support by phone, email or the contact form. The Support page lists every way to get in touch.",
      ],
    },
  ],
  tools: [
    { href: "/track", label: "Track a parcel", body: "Enter your tracking ID for the latest update." },
    { href: "/support", label: "Help centre", body: "Answers about deliveries, delays and exceptions." },
    { href: "/contact", label: "Contact us", body: "Talk to the JMS team by phone or email." },
  ],
};
