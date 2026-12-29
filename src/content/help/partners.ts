import type { HelpArticle } from "@/lib/help/types";

export const PARTNER_ARTICLES: HelpArticle[] = [
  {
    slug: "become-a-jms-rider",
    category: "riders-and-partners",
    title: "Becoming a JMS rider",
    excerpt: "What you need to apply, how JMS reviews every rider, and what happens after you are approved.",
    keywords: ["rider", "dispatch rider", "driver", "job", "apply", "okada", "bike", "delivery work"],
    updatedAt: "2026-12-13",
    popular: true,
    sections: [
      {
        id: "requirements",
        heading: "What you need",
        body: [
          {
            list: [
              "A valid government ID.",
              "A valid rider's or driver's licence.",
              "Your vehicle's papers.",
              "A smartphone with a camera and mobile data.",
              "A bank account in your own name, for earnings withdrawals.",
            ],
          },
          { placeholder: "[PLACEHOLDER: minimum age, accepted vehicle types and any guarantor requirement]" },
        ],
      },
      {
        id: "apply",
        heading: "Applying",
        body: [
          "Go to Partners, then Become a rider, and complete the application. You can take photos of your documents with your phone camera as you go.",
        ],
      },
      {
        id: "approval",
        heading: "How approval works",
        body: [
          "JMS staff review every application and check every document. You cannot accept jobs until you are approved. While you wait, the app shows your application as pending. If something is missing or unclear, we tell you what to fix.",
          { placeholder: "[PLACEHOLDER: typical review time and whether an in-person induction is required]" },
        ],
      },
      {
        id: "earnings",
        heading: "Earnings",
        body: [
          "Each completed job adds its commission to your earnings wallet. You can see every job and payment in your history and withdraw to your verified bank account.",
          { placeholder: "[PLACEHOLDER: commission rates and withdrawal schedule, supplied by JMS]" },
        ],
      },
    ],
  },
  {
    slug: "rider-app-guide",
    category: "riders-and-partners",
    title: "Using the rider app: jobs, scans and proof of delivery",
    excerpt:
      "Install the app, go online, accept jobs, scan parcels and confirm delivery, including what happens when you lose signal.",
    keywords: ["rider app", "scan", "proof of delivery", "otp", "offline", "location", "gps", "install"],
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "install",
        heading: "Install JMS on your phone",
        body: [
          "JMS is a web app you install from the browser, with no app store needed. On Android, open the site in Chrome and choose Install app. On iPhone, open it in Safari, tap Share, then Add to Home Screen. Always open JMS from the icon so job alerts can reach you.",
        ],
      },
      {
        id: "jobs",
        heading: "Taking a job",
        body: [
          {
            ordered: [
              "Switch to Online when you are ready to work.",
              "New jobs arrive with a sound and a vibration. Accept or decline before the countdown ends.",
              "Open the job for the pickup and drop-off details, then tap to navigate in Google Maps or Apple Maps.",
              "At pickup, scan the parcel's QR code and take a photo.",
              "At delivery, scan again, then enter the receiver's delivery code, collect a signature or take a photo. If delivery fails, choose the reason.",
            ],
          },
        ],
      },
      {
        id: "location",
        heading: "Keep JMS open while on a delivery",
        body: [
          "Your live location is shared with JMS and the customer only while a job is active and the app is open on screen. Web apps cannot track location in the background, so if you switch away or lock the phone, updates stop. JMS keeps the screen awake during an active job to help.",
        ],
      },
      {
        id: "offline",
        heading: "No signal? Keep working",
        body: [
          "Scans, photos and status changes are saved on your phone and sent as soon as you are back online. You will see a Pending sync badge until they have gone. Do not clear your browser data while anything is pending.",
        ],
      },
    ],
  },
  {
    slug: "courier-and-freight-partners",
    category: "riders-and-partners",
    title: "Partnering with JMS as a courier or freight company",
    excerpt: "How courier and freight companies apply, what JMS checks, and how jobs, handovers and settlements work.",
    keywords: ["partner company", "freight", "haulage", "logistics company", "fleet", "settlement", "contract"],
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "model",
        heading: "How JMS works with partners",
        body: [
          "JMS runs booking, pricing, tracking and customer care. Approved courier and freight companies move goods on the routes they are assigned, by road, air or sea. Customers see one JMS tracking ID from start to finish.",
        ],
      },
      {
        id: "apply",
        heading: "Applying",
        body: [
          "Go to Partners, then Courier and freight companies, and complete the company application with your business licence and the other documents requested. JMS reviews and approves every partner before they can carry a single parcel.",
          { placeholder: "[PLACEHOLDER: full partner document list, insurance requirements and contract terms]" },
        ],
      },
      {
        id: "working",
        heading: "Working with JMS",
        body: [
          {
            list: [
              "Accept or decline trunk jobs on the partner job board.",
              "Scan every handover in batches, so tracking stays accurate.",
              "Manage your routes, service areas and team members.",
              "See settlements and request payouts in the partner portal.",
            ],
          },
          { placeholder: "[PLACEHOLDER: settlement cycle and payment terms for partner companies]" },
        ],
      },
    ],
  },
];
