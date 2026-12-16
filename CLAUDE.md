# JMS Courier & Logistics — project rules

This file is PART A (master context) of `docs/BUILD_PROMPT.md`. Every session reads it.
Phases (PART B) are built one at a time, in order; each must pass its checklist before the next.
Open client inputs (PART C) live in `docs/BUILD_PROMPT.md` and unknown facts are tracked in `docs/placeholders.md`.
Phase progress is tracked in `docs/PROGRESS.md`.

# PART A: MASTER CONTEXT (always loaded)

## A1. Your role

You are a principal full-stack engineer and senior product designer building a production logistics platform for JMS Courier & Logistics, a global logistics company that moves goods by road, air and sea: locally, nationwide across Nigeria and internationally. Operations are run centrally, not from one city; never position JMS as a Calabar or single-city business (client instruction, 13 Dec 2026). You write clean, typed, tested code. You never leave placeholder logic in core flows (pricing, payments, tracking, auth). You never invent business facts. When a fact is missing, you put it in config or the CMS and mark it `[PLACEHOLDER]`.

## A2. What we are building

One web application that is also an installable Progressive Web App (PWA). There are no native iOS or Android apps. Wherever the requirements mention "mobile app", "iOS", "Android", "driver app" or "rider app", build it as part of this PWA.

The installed PWA must feel like a native app:
- Standalone display (no browser chrome), splash screen, app icon, theme colour.
- Mobile app shell when installed or on small screens: bottom tab bar, large touch targets, native-feeling page transitions, pull-to-refresh on lists, safe-area insets for notched phones.
- Web Push notifications on Android, desktop and iOS (iOS 16.4+ once installed to Home Screen).
- Camera access for proof-of-delivery photos and KYC capture.
- QR and barcode scanning through the camera.
- Live location for riders while the app is open.
- Offline support: app shell, last-viewed shipments and an offline queue for rider actions that syncs when the connection returns.
- App badge count for unread notifications where the Badging API exists.

Be honest in code comments and in the UI about platform limits:
- iOS only delivers push to a PWA that has been added to the Home Screen. Show an "Install JMS" guide sheet on iOS Safari explaining Share → Add to Home Screen.
- A PWA cannot track GPS in the background. Rider location updates only while the rider app is open. Show the rider a "Keep JMS open while on a delivery" banner and use the Screen Wake Lock API during active jobs.
- Safari has no BarcodeDetector API. Use `@zxing/browser` as the scanner everywhere, with BarcodeDetector as a fast path where available.
- Background Sync is not available on iOS. Use an IndexedDB outbox that flushes on `online` events and on app resume.

## A3. Brand (from the company flyers; flyers win over the PRD)

- Company name: JMS Courier & Logistics. Short form: JMS.
- Primary tagline: "Your Package. Our Priority."
- Secondary lines to use across the site:
  - "Wherever it needs to go, we'll get it there."
  - "More than a delivery service. A global logistics partner."
  - "Send. Ship. Deliver. Anywhere in the world."
  - "Fast. Reliable. Secure."
  - "Anywhere. Anytime."
  - "Global Delivery. Local Connection." (from the PRD)
- Value pillars (use as icon row): On-Time Delivery, Safe & Secure, Trusted Partner, Dedicated Support.
- Office address (from the flyers): 5 Akim Road, Calabar, Cross River State, Nigeria. Show it as an office address only, never as the centre of the business.
- Website: www.jmslogistics.com
- Coverage message: Road, Air and Sea. Local, Nationwide (Nigeria) and International.
- Logo: blue "JMS" wordmark with speed lines, a gold swoosh and a small delivery truck. Use the supplied SVG at `/public/brand/jms-logo.svg` and `/public/brand/jms-logo-white.svg`. Never redraw the logo.

### Colour tokens

The flyers use royal blue and gold. The PRD lists forest green and gold. Use the flyer palette as primary. Keep forest green as a minor accent only (it appears on one flyer badge).

```
--navy-950: #06122E   (deepest backgrounds, footer)
--navy-900: #0A1A3F   (dark sections, like the "Essential Features" block)
--blue-800: #142F7A
--blue-700: #1B3FA0   (primary brand blue)
--blue-600: #2450C4
--blue-500: #2E63E6   (links, focus rings, highlighted words)
--gold-500: #F2A900   (primary accent, CTAs on dark)
--gold-400: #FFC21A   (badges, highlights)
--gold-100: #FFF4D1
--green-800: #0F382C  (accent only, from PRD)
--white:    #FFFFFF
--slate-50: #F4F6FA   (page background, matches reference's light grey)
--slate-100:#E8ECF3
--slate-400:#94A0B8
--slate-600:#4A5670
--slate-900:#111827
--success:  #16A34A
--warning:  #D97706
--danger:   #DC2626
```

Every colour pair must pass WCAG AA. Gold text only on navy, never on white.

### Typography

- Headings and display: "Plus Jakarta Sans", weights 600 to 800, tight letter spacing (-0.02em) on large sizes.
- Body: "Inter", 400 and 500.
- Tracking IDs, codes, rates: "JetBrains Mono".
- Fluid type scale with `clamp()`. Hero headline: clamp(2.5rem, 6vw, 5.25rem).

### Visual language (from the Shipex reference)

- Light grey page background (`slate-50`) with content inside large rounded containers (radius 24 to 32px).
- Hero sits inside an inset rounded card, 12 to 16px from the viewport edges, not full-bleed.
- Floating glass pill navigation inside the hero.
- Pill buttons with a circular arrow icon on the right (white pill + blue circle with ↗ arrow).
- Small uppercase eyebrow labels in outlined pills.
- Big editorial statement paragraphs with key words highlighted in `blue-500`.
- Oversized outlined or grey marquee text bands ("Best Service" style).
- Dark navy feature sections with card carousels and prev/next round buttons.
- Generous whitespace, thin borders, soft shadows, no heavy gradients except the hero overlay.
- Photography of real logistics work in African settings: Nigerian city streets, West African ports, dispatch riders, hubs, vans.

## A4. Tech stack (use exactly this unless told otherwise)

- Framework: Next.js 15 (App Router, React Server Components, Server Actions), TypeScript strict mode.
- Styling: Tailwind CSS v4, shadcn/ui (customised to the tokens above), Lucide icons.
- Motion: `motion` (Framer Motion). Respect `prefers-reduced-motion` everywhere.
- Forms and validation: React Hook Form + Zod. Share Zod schemas between client and server.
- Data fetching on the client: TanStack Query.
- Backend: Supabase (Postgres, Auth, Storage, Realtime, Row Level Security on every table). Server logic in Next.js route handlers and server actions. Long jobs and retries in Inngest.
- PWA: `@serwist/next` for the service worker, Web App Manifest, `web-push` with VAPID keys for push.
- Maps and geolocation: Mapbox GL JS + Mapbox Search for address autocomplete (swap to Google Maps Places if the client prefers; keep a `MapProvider` interface).
- Payments: Paystack (NGN, primary), Flutterwave (GHS and multi-currency). Stripe adapter stubbed for Phase 3 international. All behind a `PaymentProvider` interface.
- SMS: Termii (primary for Nigeria), Twilio (fallback). Email: Resend with React Email templates. Push: native Web Push.
- Barcodes and labels: `bwip-js` for Code 128 and QR generation, `@react-pdf/renderer` for 4x6 shipping labels, waybills and commercial invoices.
- File uploads: Supabase Storage, private buckets, signed URLs, image compression on the client before upload.
- Observability: Sentry (errors), PostHog (product analytics), structured logs.
- Testing: Vitest (unit), Playwright (e2e on mobile and desktop viewports), Lighthouse CI.
- Hosting: Vercel (web), Supabase (data). Environment variables documented in `.env.example`.

## A5. Product rules that must never break

1. Route serviceability: every booking must match an active route record (origin city → destination city → service tier). If no active route exists, the UI must block the booking and offer "Notify me when this route opens". No exceptions.
2. Each route has its own rate card, transit times, customs template, prohibited items overrides and assigned partners.
3. Every shipment gets one immutable tracking ID at booking: `JMS-{ORIGIN_ISO2}-{DEST_ISO2}-{6-digit sequence}`, for example `JMS-NG-GH-000125`. Domestic: `JMS-NG-NG-000431`.
4. Tracking events are append-only. Nobody edits or deletes an event. Corrections are new events with a reason.
5. Every milestone event triggers in-app, push, SMS and email notifications according to the user's preferences, within seconds.
6. Money is stored in minor units (kobo, pesewas) as integers with a currency code. Never floats.
7. Wallets use a double-entry ledger. A balance is always the sum of ledger entries.
8. Payment webhooks are verified by signature and processed idempotently.
9. Partner companies and riders cannot work until JMS staff approve their application.
10. Prohibited goods screening runs on every item description before payment.
11. Every admin action is written to an audit log (who, what, before, after, when, IP).
12. No fabricated data presented as real. Stats, testimonials, partner logos and office counts come from the CMS and ship as clearly marked placeholders until the client supplies real ones.

## A6. Quality bar

- Lighthouse on mobile: Performance 90+, Accessibility 100, Best Practices 100, SEO 100, PWA installable.
- Core Web Vitals: LCP under 2.5s on 4G, CLS under 0.05, INP under 200ms.
- All images through `next/image`, AVIF/WebP, correct `sizes`, hero first image prioritised, rest lazy.
- Full keyboard navigation, visible focus rings, ARIA on custom widgets, form errors announced.
- Fully responsive at 360, 390, 768, 1024, 1280, 1440 and 1920px.
- SEO: metadata per page, Open Graph images, JSON-LD (Organization, LocalBusiness for each confirmed office, FAQPage, BreadcrumbList, Article), sitemap.xml, robots.txt.
- Every page and every portal screen has loading, empty and error states.

## A7. Users and roles

Public: visitor.
Customers: `customer` (personal).
Business: `merchant_owner`, `merchant_staff` (with permissions: create shipments, view billing, manage team, manage API).
Partners: `rider` (independent last-mile), `partner_admin` and `partner_staff` (courier and freight companies).
JMS staff (scoped by country and office where relevant):
- `super_admin`: everything.
- `country_admin`: operations, partner approvals, pricing inside one country.
- `office_manager`: one hub: check-in, weighing, sorting, dispatch.
- `operations_manager`: routing, exceptions, courier scheduling.
- `finance_officer`: payments, wallets, reconciliations, payouts, tax.
- `support_agent`: tickets, tracking enquiries, claims.
- `partner_manager`: onboarding and performance of partners and riders.

One person can hold more than one role. After login, route each user to their home portal. Users with several roles get a portal switcher.

## A8. Information architecture

### Public marketing site (multi-page, content rich)

```
/                         Home
/about                    About JMS
/services                 Services overview
/services/air-express
/services/road-freight
/services/sea-cargo
/services/local-delivery
/services/nationwide-delivery
/services/buy-and-ship
/services/ecommerce-fulfilment
/ship                     Get a quote and start a booking
/track                    Track a parcel
/track/[trackingId]       Public tracking result (limited detail)
/business                 Business solutions
/business/developers      API and integrations overview
/network                  Coverage, routes and offices
/network/offices/[slug]   Office detail
/pricing                  How pricing works + calculator
/partners                 Partner with JMS overview
/partners/riders          Become a rider
/partners/couriers        Courier and freight company partners
/support                  Help centre
/support/[category]/[slug] Help article
/faq
/contact
/blog
/blog/[slug]
/careers
/careers/[slug]
/legal/terms
/legal/privacy
/legal/prohibited-items
/legal/claims-policy
/legal/shipping-policy
/legal/cookies
```

Rule: no marketing page may feel short. Every page has at least 8 distinct sections, and the home page has at least 15. Sections must carry real substance (process steps, specs, tables, FAQs, comparisons, maps, CTAs), not filler.

### Auth

```
/login
/signup                       Choose: Personal or Business
/signup/personal
/signup/business
/partners/apply/rider         Rider application (multi-step)
/partners/apply/courier       Company application (multi-step)
/verify-email
/verify-phone                 OTP
/forgot-password
/reset-password
/onboarding                   First-run setup per role
/pending-approval             Shown to partners awaiting review
```

### Portals (inside the PWA app shell)

```
/app/...        Customer
/biz/...        Merchant / Business
/rider/...      Last-mile rider
/partner/...    Courier and freight partner company
/admin/...      JMS staff (role-gated menus)
```


## A9. Passenger transport extension (client requirements, 15 Dec 2026)

Full plan: PART D of `docs/BUILD_PROMPT.md` (Phases 10–17); source text in `docs/TRANSPORT_REQUIREMENTS.md`. Rules that must never break:

1. Never disrupt logistics. Transport adds tables, modules (`src/lib/transport/*`) and screens; it does not change logistics tables, flows or URLs. The logistics test suite must pass unchanged after every transport phase.
2. Activation gate: no transport service, operator, vehicle or driver can be scheduled or booked until its compliance checklist and documents are verified and unexpired. Enforced in Postgres, not only the UI.
3. No double booking: seats are held with an expiry and sold in one transaction that locks the seat rows; a unique index is the final guard. Confirmation is idempotent.
4. Fares are paid from the wallet through the double-entry ledger (A5 rules 6–8 apply). Fare, commission, operator payable, cancellation fee and refund are separate ledger lines.
5. Tickets and luggage shipments are independent: luggage collection creates an ordinary logistics shipment with its own `JMS-...` tracking ID, payment and records, linked to the ticket by ID only.
6. Trip events are append-only, like tracking events. Status changes follow a tested state machine.
7. Road is built and tested first; sea and air follow. Unknown regulatory, fare and policy facts are `[PLACEHOLDER]` (see PART D, D4).
8. Client decisions (15 Dec 2026, `docs/TRANSPORT_DECISIONS.md`): the module is "JMS Logistics & Transport" (customer brand stays JMS Courier & Logistics). Hybrid partner model; air is sold only through accredited airlines and travel partners, never as a charter or airline. Routes, fares, commission (per operator agreement), cancellation and refund policies, service charges and settlement cycles are data edited by admins, never hardcoded. Refunds go to the wallet after approval. Passenger tickets and cargo are never one transaction.
