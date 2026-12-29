import type { BlogArticle } from "./types";

export const shippingFromNigeriaToGhana: BlogArticle = {
  slug: "shipping-from-nigeria-to-ghana",
  intro:
    "Nigeria to Ghana is one of West Africa's busiest trade lanes, and JMS serves it by air and by road. Crossing a border adds one step a domestic parcel never sees: customs. This guide explains what customs looks at, what to prepare and how to avoid the most common delays.",
  takeaways: [
    "Customs checks what is inside, what it is worth and whether it is allowed.",
    "Clear, specific item descriptions and honest values are the best way to avoid delays.",
    "A commercial invoice travels with every international shipment.",
    "Duties and taxes are set by the destination country, not by JMS.",
    "Check the prohibited and restricted list before you book: some goods need permits.",
  ],
  sections: [
    {
      id: "what-customs-does",
      heading: "What customs does",
      body: [
        "Every country checks goods coming in and going out. For a parcel from Nigeria to Ghana, that means an export check when it leaves Nigeria and an import check when it arrives in Ghana.",
        "Customs officers want to know three things: what the goods are, what they are worth and whether they are allowed. From that, they decide whether duties or taxes are due and whether any permit is needed.",
        "On your JMS tracking, the export check appears as Export cleared. The import check happens while your parcel is at the destination hub.",
      ],
    },
    {
      id: "documents",
      heading: "The documents you need",
      body: [
        "JMS prepares the paperwork from the details you enter at booking. What you provide is what customs sees, so it pays to get it right.",
        {
          list: [
            "Commercial invoice: lists each item, its quantity, value and country of origin. JMS generates it from your booking.",
            "Sender and receiver details: full names, addresses and working phone numbers on both sides.",
            "Receiver identification: customs or our delivery team may ask the receiver to show ID.",
            "Permits or certificates: only for certain goods, for example some foods, medicines, plants or cosmetics.",
          ],
        },
        "Keep the sender's and receiver's identification details to hand, because customs can ask for them.",
      ],
    },
    {
      id: "describe-your-goods",
      heading: "Describe your goods clearly",
      body: [
        'Vague descriptions are the most common reason for a customs hold. Customs cannot clear "goods", "gift" or "personal effects" without opening the box.',
        {
          list: [
            'Instead of "clothes", write "5 women\'s cotton dresses, 2 pairs of leather sandals".',
            'Instead of "electronics", write "1 used Samsung phone, 1 phone charger".',
            'Instead of "food", write "2 kg sealed packs of garri, 1 kg dried crayfish".',
          ],
        },
        "Every description is also screened against our prohibited and restricted items list before payment. If something needs review, we will tell you before you pay.",
      ],
    },
    {
      id: "declared-value",
      heading: "Declare the real value",
      body: [
        "The declared value is what the goods are actually worth: what you paid, or what they would sell for. Customs may use it to work out duties, and JMS uses it for insurance and claims.",
        "Under-declaring to reduce duties is risky. Customs can hold the shipment, revalue it or apply penalties, and a low declared value also limits what you can claim if something goes wrong.",
        "Keep receipts or invoices for valuable items. Customs may ask for them.",
      ],
    },
    {
      id: "hs-codes",
      heading: "HS codes, in plain words",
      body: [
        "Customs around the world classify goods using the Harmonized System (HS), a numbering scheme that gives every type of product a code. The code decides which duty rate applies.",
        "You do not need to know HS codes to book with JMS. If you are a business shipping the same products often, adding the HS code to your product records speeds up clearance and keeps your paperwork consistent.",
      ],
    },
    {
      id: "duties-and-taxes",
      heading: "Duties and taxes",
      body: [
        "Duties and taxes are charged by the destination country's customs authority, based on the type of goods, their value and the rules in force at the time. JMS does not set them.",
        "Whether duties apply, and how much, depends on the goods. Trade arrangements within West Africa may affect some goods, but they come with conditions and paperwork of their own.",
        "Describe the goods and their value accurately on the customs documents, so the assessment is right first time.",
        "Agree with the receiver who will pay any duties before you send, and contact support if anything about the charges is unclear.",
      ],
    },
    {
      id: "air-or-road",
      heading: "Air or road?",
      body: [
        "JMS offers two services on the Nigeria to Ghana lane. Both go through the same customs process and use the same tracking ID format, for example JMS-NG-GH-000125.",
        {
          list: [
            "Air Express: the fastest option across the border. Best for documents, samples and urgent or valuable parcels.",
            "Road Freight: good value for heavier or bulkier parcels when you can allow a few more days.",
          ],
        },
        "Your quote shows the transit window and price for each service on your exact route before you pay.",
      ],
    },
    {
      id: "avoid-delays",
      heading: "Six ways to avoid customs delays",
      body: [
        {
          ordered: [
            "Describe every item specifically, with quantities.",
            "Declare the true value and keep proof.",
            "Check the prohibited and restricted list before you pack.",
            "Give the receiver's working phone number so customs and our team can reach them.",
            "Do not pack cash, documents of value or anything not listed on the invoice.",
            "Answer quickly if JMS contacts you about a Customs hold. Most holds clear once the missing detail is supplied.",
          ],
        },
        {
          note: "This guide explains general concepts. Customs rules change, and only the customs authorities can rule on a specific shipment. Ask our team if you are unsure about an item before you book.",
          title: "Please note",
        },
      ],
    },
  ],
  tools: [
    { href: "/services/air-express", label: "Air Express", body: "Fast, cross-border delivery by air." },
    { href: "/services/road-freight", label: "Road Freight", body: "Good value for heavier parcels by road." },
    { href: "/legal/prohibited-items", label: "Prohibited items", body: "Check an item before you book." },
  ],
};
