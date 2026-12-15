import type { HelpArticle } from "@/lib/help/types";

export const SHIPPING_ARTICLES: HelpArticle[] = [
  {
    slug: "how-to-book-a-shipment",
    category: "shipping",
    title: "How to book a shipment",
    excerpt:
      "Get a quote, choose a service, add the addresses and item details, pay, and receive your tracking ID. Here is each step in order.",
    keywords: ["send a parcel", "book", "quote", "create shipment", "waybill", "how to send"],
    updatedAt: "2026-12-13",
    popular: true,
    sections: [
      {
        id: "before-you-start",
        heading: "Before you start",
        body: [
          "Have these ready and booking takes a few minutes:",
          {
            list: [
              "The pickup or drop-off city and the destination city.",
              "The weight of the parcel and its length, width and height in centimetres.",
              "A clear description of what is inside, item by item, with a value for each.",
              "The sender's and receiver's names, phone numbers and full addresses.",
              "For international shipments, the information needed for the customs declaration (see the Customs articles).",
            ],
          },
        ],
      },
      {
        id: "steps",
        heading: "Booking step by step",
        body: [
          {
            ordered: [
              "Go to Ship (or Quick Quote on the home page) and choose where the parcel is going from and to.",
              "Enter the weight and dimensions. The quote uses the chargeable weight, which is the higher of the actual and volumetric weight.",
              "Compare the service tiers available on that route, with their price and transit time, and pick one.",
              "Choose pickup from your address or drop-off at a JMS office.",
              "Add the sender, receiver and item details. Every item description is screened against the prohibited items list at this step.",
              "Review the full price breakdown, add insurance cover if you want it, and pay.",
              "You receive your tracking ID straight away, by email and SMS and in your account.",
            ],
          },
        ],
      },
      {
        id: "routes",
        heading: "Only open routes can be booked",
        body: [
          "JMS only takes bookings on routes we actively serve, so every shipment has a rate card, a transit time and assigned partners behind it. If the city pair or service you need is not listed, the booking cannot go ahead.",
          "Instead you will see Notify me when this route opens. Leave your email or phone number and we will tell you as soon as it is available.",
        ],
      },
      {
        id: "after-booking",
        heading: "After you book",
        body: [
          "Your tracking ID looks like JMS-NG-GH-000125: JMS, the origin country code, the destination country code and a six-digit number. It never changes for the life of the shipment.",
          "If you chose pickup, a rider or partner collects at the address you gave. If you chose drop-off, bring the parcel to a JMS office with your tracking ID. From then on you get an update at every milestone, by the channels you choose in your notification settings.",
          { placeholder: "[PLACEHOLDER: pickup booking cut-off times and pickup windows, supplied by JMS]" },
        ],
      },
    ],
  },
  {
    slug: "chargeable-weight-explained",
    category: "shipping",
    title: "Chargeable weight: actual vs volumetric",
    excerpt:
      "Light but bulky parcels are priced on the space they take up. Learn how volumetric weight is calculated and which divisor each service uses.",
    keywords: ["volumetric weight", "dimensional weight", "dimensions", "size", "divisor", "kg", "cbm", "price"],
    updatedAt: "2026-12-13",
    popular: true,
    sections: [
      {
        id: "why",
        heading: "Why size matters as well as weight",
        body: [
          "A van, a truck or an aircraft hold fills up by space as well as by weight. A large box of pillows weighs little but takes the room of a much heavier parcel. To price fairly, JMS charges on the chargeable weight.",
        ],
      },
      {
        id: "formula",
        heading: "The formula",
        body: [
          "Chargeable weight = the higher of the actual weight and the volumetric weight.",
          "Volumetric weight (kg) = length × width × height in centimetres ÷ the service's volumetric divisor.",
          "Measure the longest point of each side, including any bulges, and round up to the next whole centimetre. If you send several identical pieces, each piece is worked out on its own and the results are added together.",
        ],
      },
      {
        id: "divisors",
        heading: "Divisors by service",
        body: [
          {
            list: [
              "Express: 5000",
              "Standard (road): 4000",
              "Air Express: 5000",
              "Road Freight: 4000",
              "Sea Cargo: no divisor. Sea cargo is priced per cubic metre (CBM) of volume.",
            ],
          },
          {
            note: "A smaller divisor gives a higher volumetric weight, so bulky parcels cost relatively more on road services than on air services of the same size.",
            title: "Good to know",
          },
        ],
      },
      {
        id: "example",
        heading: "A worked example",
        body: [
          "A box measures 50 × 40 × 30 cm and weighs 6 kg.",
          {
            ordered: [
              "Volume: 50 × 40 × 30 = 60,000 cm³.",
              "On Air Express: 60,000 ÷ 5000 = 12 kg volumetric. Chargeable weight is 12 kg, because 12 is higher than 6.",
              "On Road Freight: 60,000 ÷ 4000 = 15 kg volumetric. Chargeable weight is 15 kg.",
            ],
          },
          "The quote always shows the actual, volumetric and chargeable weights, so you can see which one was used.",
        ],
      },
      {
        id: "reduce",
        heading: "How to keep the chargeable weight down",
        body: [
          {
            list: [
              "Use the smallest box that protects the item. Empty space costs money.",
              "Combine several small items into one well-packed box rather than many loose ones.",
              "For heavy, bulky goods that are not urgent, compare Road Freight or Sea Cargo with air.",
            ],
          },
          "If the weight or size measured at the hub is different from what you entered, the price is recalculated on the measured figures before the parcel moves on. You pay the difference, or receive a refund if it measured smaller.",
        ],
      },
    ],
  },
  {
    slug: "pickup-or-drop-off",
    category: "shipping",
    title: "Pickup or drop-off: which should I choose?",
    excerpt: "Have a rider collect from your door, or bring the parcel to a JMS office. How each option works.",
    keywords: ["collection", "collect", "home pickup", "office", "drop off", "rider"],
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "pickup",
        heading: "Pickup from your address",
        body: [
          "Choose pickup when you book and give a full address with a landmark and a phone number that will be answered. A verified JMS rider or an approved partner collects the parcel and scans it. The tracking status then changes to Collected.",
          {
            list: [
              "Have the parcel packed and sealed before the rider arrives.",
              "Keep your tracking ID to hand. The rider scans the label or the QR code.",
              "Riders are approved by JMS before their first job, and you can see their name in your account.",
            ],
          },
        ],
      },
      {
        id: "drop-off",
        heading: "Drop-off at a JMS office",
        body: [
          "Bring the parcel, unsealed if it still needs checking, and your tracking ID to a JMS office. Staff check the item against your booking, weigh and measure it and scan it in.",
          "Our office at 5 Akim Road, Calabar, Cross River State takes drop-offs. Other offices and drop-off points are listed on the Network page as they open.",
          { placeholder: "[PLACEHOLDER: office opening hours and the full list of drop-off points]" },
        ],
      },
      {
        id: "compare",
        heading: "Which is right for you?",
        body: [
          {
            list: [
              "Pickup suits busy people, businesses with regular volume and heavy or awkward items.",
              "Drop-off suits you if you are near an office and want to see the parcel weighed and checked in person.",
            ],
          },
          { placeholder: "[PLACEHOLDER: any price difference between pickup and drop-off, supplied by JMS]" },
        ],
      },
    ],
  },
  {
    slug: "packaging-and-prohibited-items",
    category: "shipping",
    title: "Packaging tips and prohibited items",
    excerpt: "How to pack so your parcel arrives safely, and how JMS screens every item description before payment.",
    keywords: ["pack", "packing", "box", "fragile", "banned", "restricted", "dangerous goods", "not allowed"],
    updatedAt: "2026-12-13",
    popular: true,
    sections: [
      {
        id: "packing",
        heading: "Packing that survives the journey",
        body: [
          {
            list: [
              "Use a strong box in good condition. Old boxes lose much of their strength.",
              "Wrap each item separately and fill gaps so nothing moves when you shake the box.",
              "Keep at least 5 cm of padding between fragile items and the box walls.",
              "Seal every seam with strong tape. Avoid string, paper wrapping or loose bags on the outside.",
              "Remove old labels and barcodes so only the JMS label can be scanned.",
              "Liquids that are allowed must be in sealed, leak-proof containers inside a plastic bag.",
            ],
          },
        ],
      },
      {
        id: "screening",
        heading: "Screening before payment",
        body: [
          "Every item description is checked against the JMS prohibited items list before you can pay. Some routes and destinations restrict more items than others, so the result depends on where the parcel is going.",
          "If an item is blocked you will be told which one and why, and you cannot pay for that booking until it is removed. Describe items plainly and accurately: Two cotton shirts, not Clothes. Vague descriptions may need checking by our team.",
        ],
      },
      {
        id: "never-send",
        heading: "Things you can never send",
        body: [
          "The full list is on the Prohibited items page. It covers illegal goods, weapons, explosives and other dangerous goods, among others. Customs rules in the destination country can add more.",
          {
            note: "Declaring an item falsely to get past screening can lead to the shipment being held or returned, and may be reported to the authorities.",
            title: "Honest declarations",
          },
        ],
      },
    ],
  },
];
