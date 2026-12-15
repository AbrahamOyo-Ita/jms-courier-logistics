import { brand } from "@/lib/config/brand";
import type { LegalDoc } from "./types";
import { contactLine, legalEntity, office } from "./shared";

export const privacy: LegalDoc = {
  slug: "privacy",
  name: "Privacy policy",
  title: "Privacy policy",
  description:
    "How JMS collects, uses, shares and protects personal data when you visit our website, use the app or send goods with us, and the rights you have under Nigerian data protection law.",
  summary:
    "We collect the personal data we need to move your goods, keep you updated and run a safe network, and nothing more. We never sell your data. This policy explains what we collect, why, who we share it with, how long we keep it and how to exercise your rights.",
  image: { src: "/images/hero/warehouse-worker-scanning-package.jpg", alt: "A JMS team member scanning a parcel" },
  sections: [
    {
      id: "who-we-are",
      heading: "Who we are",
      body: [
        `${brand.name} ("JMS") is the data controller for personal data collected through ${brand.website}, the JMS app and our services.`,
        { placeholder: legalEntity },
        {
          placeholder:
            "[PLACEHOLDER: Data Protection Officer name and contact, and NDPC registration details if applicable]",
        },
      ],
    },
    {
      id: "data-we-collect",
      heading: "The data we collect",
      body: [
        {
          list: [
            "Account details: name, email address, phone number, password (stored as a secure hash), country and city.",
            "Shipment details: sender and receiver names, addresses, phone numbers, item descriptions, declared values, weights and photos taken for proof of delivery or claims.",
            "Payment details: amounts, references and status from our payment providers. We do not store full card numbers.",
            "Business details: company name, team members and their permissions, billing records.",
            "Rider and partner applications: identity documents, licences, vehicle papers, bank details for payouts, and photos taken for verification (KYC).",
            "Location: a rider's live location while the rider app is open on an active job. Customers' location only if they choose to share it, for example to fill in an address.",
            "Communications: messages, support tickets, claims and call notes.",
            "Technical data: device and browser type, IP address, pages viewed, error reports and notification subscription tokens.",
          ],
        },
      ],
    },
    {
      id: "how-we-use-data",
      heading: "How we use your data",
      body: [
        {
          list: [
            "To quote, book, collect, carry, clear through customs and deliver your shipments.",
            "To send tracking updates in the app, by push notification, SMS and email, according to your preferences.",
            "To take payments, issue invoices, run wallets and pay riders and partners.",
            "To verify riders and partners before they can work on the network.",
            "To screen item descriptions for prohibited goods, prevent fraud and keep our network safe.",
            "To handle support requests, complaints and claims.",
            "To improve our services and fix problems, using aggregated or pseudonymised data where we can.",
            "To send newsletters and offers, only if you have opted in. You can unsubscribe at any time.",
            "To meet our legal obligations, including customs, tax and law enforcement requests.",
          ],
        },
      ],
    },
    {
      id: "legal-bases",
      heading: "Our lawful bases",
      body: [
        "Under the Nigeria Data Protection Act 2023 (NDPA) we must have a lawful basis for each use of personal data. We rely on:",
        {
          list: [
            "Contract: to provide the services you book or sign up for.",
            "Legal obligation: for customs, tax, accounting and regulatory duties.",
            "Legitimate interests: for fraud prevention, network safety, service improvement and audit trails, balanced against your rights.",
            "Consent: for marketing messages and optional features such as location sharing. You can withdraw consent at any time.",
            "Vital interests: in rare cases where someone's safety is at risk.",
          ],
        },
      ],
    },
    {
      id: "sharing",
      heading: "Who we share data with",
      body: [
        "We share personal data only with people who need it to deliver your shipment or run our service, and we require them to protect it.",
        {
          list: [
            "Approved partner companies and verified riders, who see only the details they need to collect and deliver.",
            "Customs and other authorities, for international shipments and where the law requires.",
            "Payment providers, to process payments and payouts.",
            "SMS, email and notification providers, to send your updates.",
            "Hosting, database, maps, error monitoring and analytics providers that run our platform.",
            "Professional advisers, insurers and, if JMS is ever reorganised or sold, the new owner under the same protections.",
          ],
        },
        "We never sell your personal data.",
        {
          placeholder:
            "[PLACEHOLDER: named list of processors (for example hosting, payments, SMS and email providers) once contracts are confirmed]",
        },
      ],
    },
    {
      id: "international-transfers",
      heading: "International transfers",
      body: [
        "International shipments mean some data travels with the goods to other countries. Some of our technology providers may also store data outside Nigeria.",
        "Where we transfer personal data outside Nigeria, we do so on a basis allowed by the NDPA, such as adequate protection in the destination country, appropriate contractual safeguards or because the transfer is needed to perform your contract.",
      ],
    },
    {
      id: "retention",
      heading: "How long we keep data",
      body: [
        "We keep personal data only as long as we need it for the purpose it was collected, or as the law requires.",
        {
          list: [
            "Shipment and tracking records: kept for the period required for tax, customs and claims. Tracking events are never edited, but personal details can be removed when no longer needed.",
            "Payment and ledger records: kept for the period required by accounting and tax law.",
            "Rider and partner verification documents: kept while the account is active and for a limited period after.",
            "Marketing preferences: until you unsubscribe or ask us to delete them.",
          ],
        },
        { placeholder: "[PLACEHOLDER: specific retention periods for each record type]" },
      ],
    },
    {
      id: "security",
      heading: "How we protect data",
      body: [
        "We use encryption in transit, private storage with time-limited links for documents and photos, row-level access controls so each person sees only their own data, and an audit log of every staff action. Access for staff is limited by role, country and office.",
        "No system is perfectly secure. If a breach affects your personal data in a way that poses a risk to you, we will tell you and the regulator as the law requires.",
      ],
    },
    {
      id: "your-rights",
      heading: "Your rights",
      body: [
        "Under the NDPA you generally have the right to:",
        {
          list: [
            "Be informed about how your data is used (this policy).",
            "Access the personal data we hold about you and get a copy.",
            "Have inaccurate data corrected.",
            "Have data deleted where we no longer have a reason to keep it.",
            "Restrict or object to certain uses, including direct marketing.",
            "Receive your data in a portable format.",
            "Withdraw consent at any time, without affecting earlier processing.",
            "Not be subject to decisions based solely on automated processing that significantly affect you.",
            "Complain to the Nigeria Data Protection Commission (NDPC).",
          ],
        },
        `To use any of these rights, contact us. ${contactLine} We may need to confirm your identity first.`,
        { placeholder: "[PLACEHOLDER: response timeline for data subject requests]" },
      ],
    },
    {
      id: "children",
      heading: "Children",
      body: [
        "Our services are not designed for children, and we do not knowingly create accounts for anyone under the age of majority. Children's details may appear on shipments as receivers; we treat them with the same care.",
      ],
    },
    {
      id: "cookies",
      heading: "Cookies and device storage",
      body: [
        "We use a small number of cookies and device storage to keep you signed in, make the app work offline and remember your choices. Our cookie policy lists each one.",
      ],
    },
    {
      id: "contact",
      heading: "Contact us",
      body: [`Questions about this policy or your data? ${contactLine}`, `Our office: ${office}.`],
    },
  ],
};
