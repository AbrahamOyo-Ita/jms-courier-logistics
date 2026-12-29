import type { HelpArticle } from "@/lib/help/types";

export const PAYMENTS_ARTICLES: HelpArticle[] = [
  {
    slug: "how-prices-are-calculated",
    category: "payments",
    title: "How your shipping price is calculated",
    excerpt:
      "Every line of a JMS quote explained: base rate, freight, fuel surcharge, customs handling and the minimum charge.",
    keywords: ["cost", "price", "rate", "fee", "charges", "quote breakdown", "fuel surcharge", "how much"],
    updatedAt: "2026-12-13",
    popular: true,
    sections: [
      {
        id: "same-for-everyone",
        heading: "One formula, applied the same way for everyone",
        body: [
          "Each route has its own rate card. Your quote is worked out from that rate card and the chargeable weight of your parcel, and every line is shown before you pay.",
        ],
      },
      {
        id: "lines",
        heading: "The lines on your quote",
        body: [
          {
            list: [
              "Base rate: a fixed amount for the route and service.",
              "Freight: chargeable weight × the route's per-kg rate (or volume × the per-CBM rate for sea cargo).",
              "Fuel surcharge: a percentage of the subtotal that follows fuel costs.",
              "Customs handling: international shipments only, for preparing and lodging customs paperwork.",
              "Minimum charge: if the total would be below the route's minimum, the minimum applies and the quote says so.",
            ],
          },
          "Duties and taxes charged by customs authorities are separate from the JMS price. See the Customs articles.",
        ],
      },
      {
        id: "currency",
        heading: "Currency",
        body: [
          "Prices are shown in the currency of the country the shipment starts in, for example naira (NGN) in Nigeria and cedi (GHS) in Ghana. We store and charge exact amounts, so what you see on the quote is what you pay.",
        ],
      },
      {
        id: "changes",
        heading: "When the price can change",
        body: [
          "A quote is locked for 30 minutes. If you pay within that time, you pay the quoted price. After that, the quote is worked out again on the current rate card.",
          "If the parcel measured at the hub is heavier or bigger than declared, the price is recalculated on the measured figures. You pay the difference, or receive a refund if it measured smaller.",
        ],
      },
    ],
  },
  {
    slug: "ways-to-pay",
    category: "payments",
    title: "Ways to pay",
    excerpt:
      "Pay by card, bank transfer or USSD through Paystack and Flutterwave, or from your JMS wallet. When a booking counts as paid.",
    keywords: ["card", "bank transfer", "ussd", "paystack", "flutterwave", "payment failed", "debit", "checkout"],
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "methods",
        heading: "Payment methods",
        body: [
          {
            list: [
              "Naira payments go through Paystack: card, bank transfer and USSD.",
              "Cedi and other supported currencies go through Flutterwave.",
              "Your JMS wallet, if it has enough balance.",
            ],
          },
          "JMS never sees or stores your full card number. Card details are entered on the payment provider's secure page.",
        ],
      },
      {
        id: "confirmed",
        heading: "When your booking is confirmed",
        body: [
          "A booking is confirmed only when the payment provider confirms the payment to us directly. This normally takes seconds. Each payment is processed once, so a slow page or a double tap will not charge you twice for the same booking.",
        ],
      },
      {
        id: "failed",
        heading: "If a payment fails or you are debited without a booking",
        body: [
          {
            ordered: [
              "Do not pay again straight away. Check your account's Payments page first: the booking may already be confirmed.",
              "If money left your account but no booking appears, contact support with the date, amount and the bank or provider reference.",
              "We check the payment with the provider and either confirm the booking or start a refund.",
            ],
          },
          { placeholder: "[PLACEHOLDER: refund timelines by payment method, confirmed by JMS finance]" },
        ],
      },
    ],
  },
  {
    slug: "jms-wallet",
    category: "payments",
    title: "Using your JMS wallet",
    excerpt:
      "Top up once and pay for shipments in one tap. How the wallet balance is kept and where to see every transaction.",
    keywords: ["wallet", "top up", "balance", "fund wallet", "credit", "statement", "ledger"],
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "what",
        heading: "What the wallet is for",
        body: [
          "The wallet lets you pay for shipments without entering payment details every time. Top it up with any supported payment method, then choose Wallet at checkout.",
        ],
      },
      {
        id: "balance",
        heading: "How your balance is kept",
        body: [
          "Every top-up, payment, refund and adjustment is recorded as an entry in a ledger. Your balance is always the total of those entries, so it can always be explained line by line. Nothing changes the balance without an entry you can see.",
        ],
      },
      {
        id: "statement",
        heading: "Your statement",
        body: [
          "Your wallet page lists every entry with its date, amount, reference and the shipment it relates to.",
          {
            placeholder:
              "[PLACEHOLDER: whether wallet balances can be withdrawn to a bank account, and any limits, confirmed by JMS finance]",
          },
        ],
      },
    ],
  },
];
