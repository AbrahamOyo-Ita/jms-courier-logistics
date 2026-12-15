import type { HelpArticle } from "@/lib/help/types";

export const BUSINESS_ARTICLES: HelpArticle[] = [
  {
    slug: "open-a-business-account",
    category: "business",
    title: "Opening a business account",
    excerpt:
      "Who a business account is for, what you need for verification (KYB), and what you get once you are approved.",
    keywords: ["merchant", "company account", "kyb", "verification", "cac", "sme", "online store"],
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "who",
        heading: "Who it is for",
        body: [
          "Business accounts suit online stores, SMEs and companies that ship regularly. You get one place to book, pay, track and report on every shipment your team sends.",
        ],
      },
      {
        id: "features",
        heading: "What you get",
        body: [
          {
            list: [
              "Bulk booking from a CSV or Excel file.",
              "A business wallet, and post-paid credit with monthly invoices for approved merchants.",
              "Team members with their own permissions.",
              "Delivery analytics: volume, spend, top routes and on-time rate.",
              "API keys and webhooks to connect your store or system.",
            ],
          },
        ],
      },
      {
        id: "steps",
        heading: "How to sign up",
        body: [
          {
            ordered: [
              "Choose Sign up, then Business.",
              "Verify your email address and phone number.",
              "Add your company details and upload the verification documents we ask for.",
              "JMS reviews them. You can explore the dashboard while you wait.",
            ],
          },
          { placeholder: "[PLACEHOLDER: list of KYB documents required per country, and typical review time]" },
        ],
      },
    ],
  },
  {
    slug: "bulk-booking-with-csv",
    category: "business",
    title: "Booking many shipments at once with CSV",
    excerpt:
      "Upload a spreadsheet of orders, fix any problems row by row, see every price, pay once and print all labels together.",
    keywords: ["bulk upload", "csv", "excel", "spreadsheet", "many orders", "batch", "labels"],
    updatedAt: "2026-12-13",
    popular: true,
    sections: [
      {
        id: "how",
        heading: "How bulk booking works",
        body: [
          {
            ordered: [
              "Download the template from Bulk booking in your business dashboard.",
              "Fill in one row per shipment: receiver, address, destination city, items, weight and dimensions.",
              "Upload the file and match your columns to ours if they are named differently.",
              "Each row is checked. Problems are shown inline, so you can fix them without re-uploading.",
              "See the price for every row and the total, then pay once from your wallet or by card.",
              "Download all the 4x6 labels in one PDF.",
            ],
          },
        ],
      },
      {
        id: "checks",
        heading: "What each row is checked for",
        body: [
          {
            list: [
              "The destination is on an open route for the service you chose.",
              "Every item description passes prohibited items screening.",
              "Phone numbers and addresses are complete.",
              "Weights and dimensions are present and sensible.",
            ],
          },
          "A row that fails is held back. The rest can still be booked.",
        ],
      },
    ],
  },
  {
    slug: "team-members-and-permissions",
    category: "business",
    title: "Team members and permissions",
    excerpt:
      "Invite staff to your business account and decide who can book, see billing, manage the team or use the API.",
    keywords: ["staff", "invite", "users", "roles", "access", "permissions", "team"],
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "invite",
        heading: "Inviting a team member",
        body: [
          "The account owner, or anyone with the Manage team permission, can invite people by email from Team in the business dashboard. Each person signs in with their own login, so every action is traceable to them.",
        ],
      },
      {
        id: "permissions",
        heading: "The four permissions",
        body: [
          {
            list: [
              "Create shipments: book, edit drafts and print labels.",
              "View billing: see the wallet, invoices and payments.",
              "Manage team: invite, change and remove team members.",
              "Manage API: create and revoke API keys and webhook endpoints.",
            ],
          },
          "Give each person only what they need. Someone packing orders usually needs Create shipments and nothing else.",
        ],
      },
      {
        id: "leaving",
        heading: "When someone leaves",
        body: [
          "Remove them from Team straight away. If they could manage API keys, create new keys and revoke the old ones.",
        ],
      },
    ],
  },
  {
    slug: "api-and-webhooks",
    category: "business",
    title: "Getting started with the JMS API",
    excerpt:
      "Use test and live API keys to get quotes, create shipments, print labels and receive tracking updates by webhook.",
    keywords: ["api", "developer", "integration", "webhook", "api key", "sandbox", "shopify", "woocommerce"],
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "what",
        heading: "What the API does",
        body: [
          "The JMS REST API lets your store or system get quotes, create, list and cancel shipments, fetch labels and read tracking. Webhooks tell your system the moment a shipment's status changes.",
        ],
      },
      {
        id: "keys",
        heading: "Test and live keys",
        body: [
          "Create keys under Developers in your business dashboard (you need the Manage API permission). Test keys never create real shipments or take payment, so you can build safely. Switch to live keys when you are ready.",
          {
            note: "Treat API keys like passwords. Keep them on your server, never in a website or mobile app that customers can download.",
            title: "Keep keys secret",
          },
        ],
      },
      {
        id: "webhooks",
        heading: "Webhooks",
        body: [
          "Add an endpoint URL and JMS sends signed events to it. Check the signature with your webhook secret before trusting an event. Failed deliveries are retried, and you can see every attempt in the event log.",
          "Full details, including endpoints, errors and rate limits, are in the developer documentation.",
        ],
      },
    ],
  },
];
