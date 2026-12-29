import { brand } from "@/lib/config/brand";
import type { LegalDoc } from "./types";
import { contactLine, legalEntity, office } from "./shared";

export const terms: LegalDoc = {
  slug: "terms",
  name: "Terms of service",
  title: "Terms of service",
  description:
    "The terms that apply when you use the JMS website and app, book a shipment, pay, or work with JMS as a business, rider or partner.",
  summary:
    "These terms explain what you can expect from JMS and what we expect from you when you use our website and app or send goods with us. Please read them with our shipping policy, prohibited items list, claims policy and privacy policy, which form part of these terms.",
  image: { src: "/images/hero/golden-sunrise-highway-big-rig.jpg", alt: "A cargo truck on a highway at sunrise" },
  sections: [
    {
      id: "about-these-terms",
      heading: "About these terms",
      body: [
        `These terms are between you and ${brand.name} ("JMS", "we", "us"). They apply to the website at ${brand.website}, the installable JMS app, and every service we provide through them.`,
        { placeholder: legalEntity },
        "By creating an account, booking a shipment or using our services, you agree to these terms. If you are using JMS for a business, you confirm you are allowed to accept these terms on its behalf.",
        "We may update these terms. The date at the top of this page shows the latest version. Shipments booked before a change stay under the terms that applied when they were booked.",
      ],
    },
    {
      id: "our-services",
      heading: "Our services",
      body: [
        "JMS arranges the collection, transport and delivery of documents, parcels and cargo by road, air and sea, locally, across Nigeria and internationally, along with related services such as Buy & Ship and e-commerce fulfilment.",
        "We carry some shipments ourselves and some through approved partner companies and verified riders. Whoever physically moves your shipment, JMS remains your point of contact and your shipment keeps one tracking ID.",
        "We only accept bookings on routes we actively serve. If a route is not open, the booking cannot go ahead.",
      ],
    },
    {
      id: "accounts",
      heading: "Your account",
      body: [
        {
          list: [
            "Give accurate details and keep them up to date.",
            "Keep your password and one-time codes private. You are responsible for activity on your account.",
            "Tell us straight away if you think someone else has used your account.",
            "Business accounts are responsible for the team members they invite and the permissions they give them.",
          ],
        },
        "We may suspend or close an account that breaks these terms, is used for fraud, or puts people, goods or our network at risk.",
      ],
    },
    {
      id: "booking-and-quotes",
      heading: "Bookings and quotes",
      body: [
        "Each quote is worked out from the route, service, chargeable weight and any extras you choose, and shows every charge before you pay. A quote is locked for a limited time once issued.",
        "Your shipment is booked when payment is confirmed (or, for approved business accounts, when it is accepted on credit terms). You will receive a tracking ID at booking.",
        "Parcels are weighed and measured at check-in. If the size, weight or contents differ from your booking, we may update the price, ask you to pay the difference, or decline the shipment.",
        { placeholder: "[PLACEHOLDER: quote validity period and re-weigh adjustment policy]" },
      ],
    },
    {
      id: "your-responsibilities",
      heading: "Your responsibilities as sender",
      body: [
        {
          list: [
            "Describe the contents accurately and completely, and declare their true value.",
            "Do not send prohibited items, and declare restricted items so they can be reviewed.",
            "Pack the shipment well enough to survive normal handling (see our packing guide).",
            "Give correct sender and receiver details, including a working phone number.",
            "Supply any documents, permits or licences the goods need, and comply with customs, export and import laws.",
            "Pay all charges, including any duties and taxes that are your responsibility.",
          ],
        },
        "You are responsible for losses, fines or costs that result from incorrect information, prohibited or undeclared goods, or poor packing.",
      ],
    },
    {
      id: "screening-and-inspection",
      heading: "Screening, inspection and refusal",
      body: [
        "Every item description is screened against our prohibited and restricted items list before payment. Restricted items are reviewed by JMS staff before a shipment is accepted.",
        "We, our partners, and customs or other authorities may open and inspect any shipment. We may refuse, hold or return a shipment that appears unsafe, illegal, prohibited or wrongly described, and we will report illegal goods to the authorities where the law requires it.",
      ],
    },
    {
      id: "payment",
      heading: "Prices and payment",
      body: [
        "Prices are shown in the currency of the route, including the taxes we are required to charge. Payments are processed by licensed payment providers; JMS does not store your full card details.",
        "Wallet balances, refunds and credits are recorded in a ledger and can be viewed in your account.",
        { placeholder: "[PLACEHOLDER: VAT treatment, refund timelines, wallet terms and business credit terms]" },
      ],
    },
    {
      id: "delivery",
      heading: "Collection and delivery",
      body: [
        "Transit times shown at booking are estimates, not guarantees, unless a service says otherwise. Delays can happen because of weather, customs, security checks, traffic or events outside our control.",
        "We deliver to the address on the booking and confirm delivery with a one-time code, a signature or a photo. Our shipping policy explains delivery attempts, unclaimed parcels and returns.",
      ],
    },
    {
      id: "customs",
      heading: "Customs, duties and taxes",
      body: [
        "International shipments must clear customs in each country. We prepare documents from the information you give us and may act as your agent to clear the goods.",
        "Duties and taxes are set by the authorities, not by JMS. Unless agreed otherwise at booking, they are payable before delivery, and a shipment may be held until they are paid.",
        { placeholder: "[PLACEHOLDER: default party responsible for duties and taxes on each international route]" },
      ],
    },
    {
      id: "liability",
      heading: "Our liability",
      body: [
        "We take care of your shipment from collection to delivery. If it is lost or damaged while in our care, you can make a claim under our claims policy.",
        "Our liability is limited to the amounts set out in the claims policy unless you bought additional cover. We are not liable for indirect or consequential losses (such as lost profit or missed deadlines), for delays outside our control, or for loss caused by incorrect information, poor packing or the nature of the goods.",
        "Nothing in these terms limits liability that cannot be limited by law.",
        { placeholder: "[PLACEHOLDER: liability limits per shipment and per kilogram, and optional cover levels]" },
      ],
    },
    {
      id: "business-and-partners",
      heading: "Business accounts, riders and partners",
      body: [
        "Business accounts, API users, riders and partner companies may have additional agreements. If they conflict with these terms, the additional agreement applies for that relationship.",
        "Riders and partner companies cannot work on the JMS network until JMS staff approve their application.",
      ],
    },
    {
      id: "acceptable-use",
      heading: "Using the website and app",
      body: [
        {
          list: [
            "Do not misuse the site: no attempts to break security, scrape data at scale, overload our systems or access other people's shipments.",
            "Do not use JMS to send threats, fraud or unlawful content.",
            "The JMS name, logo and site content belong to JMS. You may not use them without permission.",
          ],
        },
        "The app works offline for some features and relies on your device and browser for others, such as notifications and camera access. We cannot guarantee it will be available at all times.",
      ],
    },
    {
      id: "disputes",
      heading: "Complaints, disputes and governing law",
      body: [
        "If something goes wrong, contact us first. Most problems can be solved quickly by our support team.",
        `${contactLine} Our office: ${office}.`,
        "These terms are governed by the laws of the Federal Republic of Nigeria.",
        { placeholder: "[PLACEHOLDER: dispute resolution process, venue and any arbitration clause]" },
      ],
    },
  ],
};
