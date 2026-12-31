import type { ServiceStep } from "@/content/services/types";

/**
 * Copy for /services/passenger-transport (JMS Logistics & Transport, client decisions
 * 15 Dec 2026). Describes how the service works as built; no routes, fares, partner
 * names or figures, which come from the admin dashboard once JMS confirms them
 * (docs/placeholders.md rows 51–54, CLAUDE.md §A5 rule 12).
 */

export const TRANSPORT_NAME = "JMS Logistics & Transport";

export const TRANSPORT_MODES = [
  {
    mode: "road",
    title: "Road",
    body: "Intercity buses and shuttles run by approved transport operators, and later JMS's own fleet. Pick your seat on the seat map.",
  },
  {
    mode: "sea",
    title: "Sea",
    body: "Passenger boats and ferries run by licensed marine operators, and later a JMS passenger and cargo vessel. Pick your seat where the boat has assigned seating.",
  },
  {
    mode: "air",
    title: "Air",
    body: "Scheduled flights booked through accredited airlines and travel partners. JMS does not operate flights or charters.",
  },
] as const;

export const TRANSPORT_FEATURES = [
  {
    icon: "wallet",
    title: "Pay from your JMS wallet",
    body: "Top up once and pay for tickets in a tap. Every naira is recorded, and refunds go back to the same wallet.",
  },
  {
    icon: "shield-check",
    title: "Verified operators only",
    body: "Operators, vehicles, vessels, crews and routes are checked against their licences and permits before a single ticket is sold.",
  },
  {
    icon: "ticket",
    title: "QR ticket on your phone",
    body: "Your ticket lives in the JMS app. The driver or crew scans it at boarding, even without signal.",
  },
  {
    icon: "route",
    title: "Follow the trip",
    body: "See boarding, departure, delays and arrival as they happen, with live location where the vehicle shares it.",
  },
  {
    icon: "bell",
    title: "Alerts that reach you",
    body: "Departure reminders, delays and arrival notices by app notification, SMS and email, as you choose.",
    alert: { title: "Boarding soon", body: "Have your ticket ready." },
  },
  {
    icon: "heart",
    title: "Rate and report",
    body: "Rate the driver and the trip afterwards. Report a complaint or a safety incident from the ticket, and follow it to resolution.",
  },
] as const;

export const TRANSPORT_STEPS: ServiceStep[] = [
  {
    icon: "search",
    where: "In the app",
    title: "Search",
    body: "Choose road, sea or air, where you're leaving from, where you're going and the date. Only trips you can actually book are listed.",
  },
  {
    icon: "armchair",
    where: "The seat map",
    title: "Choose your seat",
    body: "Pick seats on the seat map for road and sea trips, or the number of passengers for flights. Seats are held for you while you pay.",
  },
  {
    icon: "wallet",
    where: "At checkout",
    title: "Check the terms, then pay",
    body: "See the fare, any service charge, your luggage allowance and the cancellation policy before you pay from your wallet.",
  },
  {
    icon: "ticket",
    where: "At boarding",
    title: "Board and travel",
    body: "Show the QR ticket at boarding. Follow the trip in the app, then rate it when you arrive.",
  },
];

export const TRANSPORT_LUGGAGE = {
  included: [
    "Your free luggage allowance is shown before you pay",
    "Extra luggage is charged per kilo at the operator's published rate",
    "The most you can carry per passenger is shown where the operator sets one",
    "Add luggage collection: JMS picks your bags up and delivers them as a tracked parcel",
  ],
  separate: [
    "Heavy goods and commercial cargo are booked as a cargo shipment, not on a ticket",
    "A cargo shipment has its own tracking ID, payment and receipt",
    "Prohibited items rules apply to luggage and cargo alike",
    "Collected luggage travels as a normal JMS shipment, linked to your ticket",
  ],
};

export const TRANSPORT_REFUNDS = [
  {
    icon: "file-text",
    title: "Policy shown before you pay",
    body: "Each trip shows its cancellation policy at checkout: how much is refunded depending on how long before departure you cancel.",
  },
  {
    icon: "undo",
    title: "Cancel from your account",
    body: "Cancel a ticket from My trips. The refund due under the policy is calculated straight away.",
  },
  {
    icon: "wallet",
    title: "Refunds to your wallet",
    body: "Refunds are paid to your JMS wallet, automatically or after a quick review by our finance team, depending on the policy.",
  },
  {
    icon: "clock",
    title: "Full refund if we cancel",
    body: "If the operator or JMS cancels your trip, your fare is refunded in full, with no cancellation fee.",
  },
] as const;

export const TRANSPORT_FAQS = [
  {
    question: "Is JMS Logistics & Transport part of JMS Courier & Logistics?",
    answer:
      "Yes. JMS Logistics & Transport is the passenger travel service of JMS Courier & Logistics. You use the same account, app and wallet for parcels and for travel.",
  },
  {
    question: "Which routes can I book?",
    answer:
      "Routes open one at a time, starting in Nigeria. A route appears in the app only once its operator, vehicles, crew and permits have been verified. If you can't see your route yet, it isn't open.",
  },
  {
    question: "How do I pay for a ticket?",
    answer:
      "Tickets are paid from your JMS wallet. Top up the wallet through our secure payment page, then pay for the ticket in one step. Your seat is held while you pay.",
  },
  {
    question: "Does JMS fly planes?",
    answer:
      "No. Flights are scheduled flights booked through accredited airlines and travel partners. JMS does not operate an airline or charter flights.",
  },
  {
    question: "Can I send goods on the same booking?",
    answer:
      "No. Your ticket covers you and your luggage allowance. Heavy goods and commercial cargo are booked separately as a JMS shipment, with their own tracking ID and payment.",
  },
  {
    question: "What happens if my trip is delayed or cancelled?",
    answer:
      "You get a notification as soon as the operator records a delay. If the trip is cancelled by the operator or by JMS, your fare is refunded to your wallet in full.",
  },
  {
    question: "Do I need ID to travel?",
    answer:
      "Flights need the passenger's ID details at booking. For road and sea trips, follow the operator's boarding rules shown on the trip.",
  },
  {
    question: "Can my transport company sell tickets through JMS?",
    answer:
      "Yes. Road and sea operators, airlines and accredited travel partners can apply. JMS verifies your licences and documents and agrees terms with you before your trips go on sale.",
  },
];
