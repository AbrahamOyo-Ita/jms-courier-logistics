import type { LegalDoc } from "./types";
import { contactLine } from "./shared";

export const cookies: LegalDoc = {
  slug: "cookies",
  name: "Cookie policy",
  title: "Cookie policy",
  description:
    "The cookies and device storage the JMS website and app use, what each one does and how to control them.",
  summary:
    "JMS uses very few cookies. Most of what we store on your device keeps you signed in, makes the installed app work offline or remembers a choice you made. We do not use advertising cookies, and no analytics are active today. The full list is in the table below.",
  image: { src: "/images/hero/golden-route-on-a-smartphone-map.jpg", alt: "A delivery route on a smartphone screen" },
  sections: [
    {
      id: "what-are-cookies",
      heading: "What cookies and device storage are",
      body: [
        'Cookies are small text files a website saves in your browser. Websites and installable apps can also keep data on your device in local storage, Cache Storage and IndexedDB. This policy covers all of them, and we call them "storage" together.',
      ],
    },
    {
      id: "how-we-use-them",
      heading: "How we use storage",
      body: [
        {
          list: [
            "Strictly necessary: keeping you signed in securely, and letting the installed app load fast and work offline. The site cannot work properly without these, so they do not need consent.",
            "Functional: remembering choices on your device, such as recently tracked parcels, your theme or that you closed the install prompt. None of this is sent to us.",
            "Analytics (optional, off unless you allow it): if JMS turns on product analytics, a banner asks first. Only if you choose Allow do we count page visits with PostHog, using a random identifier stored on your device. We never record what you type into forms, and no session recordings are made. Choose Cookie settings at the bottom of any page to change your mind; withdrawing consent stops collection and clears the identifier.",
          ],
        },
        "We do not use advertising or cross-site tracking cookies, and we do not sell data collected through storage.",
      ],
    },
    {
      id: "offline-app",
      heading: "The installed app and offline use",
      body: [
        "When you install JMS to your Home Screen or desktop, a service worker stores the app shell, fonts, images and recently viewed pages so the app opens quickly and works with a weak or no connection.",
        "Requests that involve signing in, payments, payment webhooks or push subscriptions are never cached. Cached copies of other data are refreshed when you are online and removed when they expire.",
        "Riders will be able to keep working offline: actions taken without signal will wait in an outbox on the device and be sent when the connection returns.",
      ],
    },
    {
      id: "notifications",
      heading: "Push notifications",
      body: [
        "If you allow notifications, your browser creates a push subscription and we store its address with your account so we can send tracking updates. You can turn notifications off at any time in your browser or device settings, or in your JMS notification preferences.",
      ],
    },
    {
      id: "third-parties",
      heading: "Third-party services",
      body: [
        "Payment pages from our payment providers (Paystack, Flutterwave) may set their own cookies when you pay. Maps are provided by Mapbox and may use device storage. If an error occurs, technical details about it (the page, browser and error message, without your form entries) are sent to our error-monitoring provider, Sentry, so we can fix it; this uses no cookies. These providers are responsible for their own storage under their own policies.",
        { placeholder: "[PLACEHOLDER: list third-party providers and links to their cookie policies once confirmed]" },
      ],
    },
    {
      id: "control",
      heading: "How to control storage",
      body: [
        {
          list: [
            "Clear cookies and site data for this site in your browser settings. You will be signed out and offline copies will be removed.",
            "On an installed app, removing the app from your device also removes its storage.",
            "Blocking strictly necessary cookies will stop sign-in from working.",
          ],
        },
      ],
    },
    {
      id: "changes",
      heading: "Changes to this policy",
      body: [
        "We will update this page whenever we add, change or remove storage, and change the date at the top. Significant changes, such as adding analytics, will be highlighted in the app.",
      ],
    },
    {
      id: "contact",
      heading: "Contact us",
      body: [`Questions about cookies or storage? ${contactLine}`],
    },
  ],
};
