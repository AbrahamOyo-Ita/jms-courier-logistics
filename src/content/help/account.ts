import type { HelpArticle } from "@/lib/help/types";

export const ACCOUNT_ARTICLES: HelpArticle[] = [
  {
    slug: "create-and-verify-your-account",
    category: "account",
    title: "Creating and verifying your account",
    excerpt: "Choose a personal or business account, verify your email and phone, and keep your login secure.",
    keywords: ["sign up", "register", "otp", "verify phone", "verify email", "login", "personal account"],
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "type",
        heading: "Personal or business?",
        body: [
          {
            list: [
              "Personal: for individuals sending and receiving parcels.",
              "Business: for companies and online sellers, with bulk booking, a business wallet, team members and the API.",
            ],
          },
          "You can track a parcel without an account. You need one to book, pay and see full shipment details.",
        ],
      },
      {
        id: "verify",
        heading: "Verifying your email and phone",
        body: [
          "After signing up we send a link to your email and a one-time code by SMS to your phone. Verified contact details mean delivery updates and receipts reach you, and nobody else can use your number to book in your name.",
          "If the SMS does not arrive, check that the number includes the right country code, wait a minute and ask for a new code.",
        ],
      },
      {
        id: "several-roles",
        heading: "If you have more than one role",
        body: [
          "One person can be, for example, a customer and a rider. After you sign in, JMS opens the right home screen for you, and a portal switcher lets you move between them.",
        ],
      },
    ],
  },
  {
    slug: "reset-your-password",
    category: "account",
    title: "Resetting your password",
    excerpt: "Forgotten your password? Reset it by email in a few steps, and keep your account safe.",
    keywords: ["forgot password", "can't log in", "reset", "locked out", "sign in problem"],
    updatedAt: "2026-12-13",
    sections: [
      {
        id: "steps",
        heading: "Reset in four steps",
        body: [
          {
            ordered: [
              "On the sign-in page, choose Forgot password.",
              "Enter the email address on your account.",
              "Open the link we send you. It only works once and expires after a short time.",
              "Choose a new password you do not use anywhere else.",
            ],
          },
        ],
      },
      {
        id: "safe",
        heading: "Staying safe",
        body: [
          {
            note: "JMS staff will never ask for your password or the one-time codes we send you, by phone, WhatsApp or email.",
            title: "We will never ask for your password",
          },
          "If you think someone else has used your account, reset your password and contact support straight away.",
        ],
      },
    ],
  },
  {
    slug: "install-the-jms-app",
    category: "account",
    title: "Installing the JMS app on Android, iPhone and desktop",
    excerpt:
      "JMS installs from your browser, with no app store. How to add it on each device and turn on push notifications.",
    keywords: ["download app", "install", "pwa", "home screen", "iphone", "android", "push notifications", "ios"],
    updatedAt: "2026-12-13",
    popular: true,
    sections: [
      {
        id: "why",
        heading: "Why install",
        body: [
          "Installed, JMS opens full screen from its own icon, loads faster, shows your last-viewed shipments without a connection and can send push notifications for each milestone.",
        ],
      },
      {
        id: "android",
        heading: "Android",
        body: [
          {
            ordered: [
              "Open the JMS website in Chrome.",
              "Tap Install app when it appears, or open the browser menu and choose Install app or Add to Home screen.",
              "Open JMS from the new icon and allow notifications when asked.",
            ],
          },
        ],
      },
      {
        id: "iphone",
        heading: "iPhone and iPad",
        body: [
          {
            ordered: [
              "Open the JMS website in Safari.",
              "Tap the Share button, then Add to Home Screen.",
              "Open JMS from the new icon on your Home Screen.",
              "Turn on notifications from inside the app when asked.",
            ],
          },
          {
            note: "Apple only sends push notifications to web apps added to the Home Screen, on iOS 16.4 or later. In a normal Safari tab, JMS cannot send push, so use SMS or email updates instead.",
            title: "iPhone push needs Add to Home Screen",
          },
        ],
      },
      {
        id: "desktop",
        heading: "Desktop",
        body: [
          "In Chrome or Edge, click the install icon in the address bar. The app opens in its own window and can show notifications.",
        ],
      },
    ],
  },
];
