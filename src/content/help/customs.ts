import type { HelpArticle } from "@/lib/help/types";

export const CUSTOMS_ARTICLES: HelpArticle[] = [
  {
    slug: "customs-basics",
    category: "customs",
    title: "Customs basics for international shipments",
    excerpt:
      "What changes when a parcel crosses a border: declarations, commercial invoices and the Export cleared milestone.",
    keywords: ["international", "border", "declaration", "commercial invoice", "export", "import", "ghana", "abroad"],
    updatedAt: "2026-12-13",
    popular: true,
    sections: [
      {
        id: "what-changes",
        heading: "What changes when you ship across a border",
        body: [
          "Every international shipment passes through export customs in the origin country and import customs in the destination country. Customs officers decide whether the goods may enter and what duties and taxes are due, using the information you declare.",
          "That is why international bookings ask for more detail about each item, and why the tracking timeline has an extra milestone, Export cleared.",
        ],
      },
      {
        id: "declare",
        heading: "What you declare for each item",
        body: [
          {
            list: [
              "A clear description: what it is and what it is made of. Ladies' cotton dresses, not Clothing.",
              "The quantity.",
              "The declared value: what you paid, or the fair market value for gifts and samples.",
              "The country where the item was made.",
              "A tariff code (HS code) if you know it. Business shippers are encouraged to add one.",
            ],
          },
        ],
      },
      {
        id: "documents",
        heading: "Documents JMS prepares for you",
        body: [
          "For international shipments, JMS generates the commercial invoice and the customs declaration automatically from your booking. They are attached to the shipment and travel with it. You can download copies from your account.",
          "Some goods need extra paperwork, such as permits or certificates, depending on the item and the destination. We tell you during booking or contact you if customs asks for something more.",
        ],
      },
      {
        id: "accuracy",
        heading: "Why accuracy matters",
        body: [
          {
            note: "Under-declaring value or describing goods vaguely is the most common reason for a customs hold. It can also lead to fines charged by the authorities. Declare exactly what is in the box and what it is worth.",
            title: "Declare honestly",
          },
        ],
      },
    ],
  },
  {
    slug: "duties-and-taxes",
    category: "customs",
    title: "Duties and taxes: who pays and when",
    excerpt:
      "Import duties and taxes are set by the destination country, not by JMS. How the estimate works and how payment is arranged.",
    keywords: ["duty", "tax", "vat", "import charges", "customs fee", "clearing"],
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "set-by-authorities",
        heading: "Set by customs, not by JMS",
        body: [
          "Duties and taxes are charged by the customs authority of the destination country. The amount depends on the type of goods, their declared value and that country's rules. They are separate from the JMS shipping price.",
          "The Customs handling line on your quote is the JMS fee for preparing and lodging the paperwork. It is not a duty or a tax.",
        ],
      },
      {
        id: "estimate",
        heading: "The estimate at booking",
        body: [
          "For international shipments, the booking shows an estimate of duties and taxes based on what you declared. It is an estimate: customs makes the final assessment when the goods arrive.",
        ],
      },
      {
        id: "who-pays",
        heading: "Who pays",
        body: [
          {
            placeholder:
              "[PLACEHOLDER: whether duties are paid by the sender at booking or by the receiver on arrival, per route]",
          },
          { placeholder: "[PLACEHOLDER: how receivers are asked to pay duties, and accepted payment methods]" },
        ],
      },
    ],
  },
  {
    slug: "customs-hold",
    category: "customs",
    title: "My shipment is on customs hold. What now?",
    excerpt: "Why customs holds happen, what we may ask you for, and how to get the shipment moving again.",
    keywords: ["held at customs", "customs delay", "stuck", "inspection", "documents needed", "seized"],
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "why",
        heading: "Why customs holds a shipment",
        body: [
          {
            list: [
              "The description or value is unclear, or looks too low for the goods.",
              "A permit, licence or certificate is needed for that type of item.",
              "Duties and taxes are due before release.",
              "The shipment was picked for a routine inspection.",
            ],
          },
        ],
      },
      {
        id: "what-we-do",
        heading: "What JMS does",
        body: [
          "The status changes to Customs hold and you are notified. Our team finds out from customs exactly what is needed and contacts the sender or receiver, whoever can supply it.",
        ],
      },
      {
        id: "what-you-do",
        heading: "What you can do",
        body: [
          {
            ordered: [
              "Reply quickly to any request from JMS. Customs storage time adds up.",
              "Send clear copies of receipts, invoices or permits through your account or by email to support.",
              "Pay any duties or taxes requested by the authority.",
            ],
          },
          "When customs releases the shipment, the timeline continues from At destination hub.",
          { placeholder: "[PLACEHOLDER: customs storage charges and who pays them, per route]" },
        ],
      },
    ],
  },
];
