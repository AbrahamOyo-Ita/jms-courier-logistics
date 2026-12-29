# JMS Courier & Logistics: Master Build Prompt

How to use this file:
1. Paste PART A into your coding agent first. If the tool supports a project rules file (CLAUDE.md, .cursorrules, AGENTS.md), save PART A there so every session reads it.
2. Then run the PART B phase prompts one at a time, in order. Do not paste the whole thing as a single task. Each phase ends with a checklist the agent must pass before you move on.
3. Fill in every item in PART C (open inputs) before launch.

---

# PART A: MASTER CONTEXT (always loaded)

## A1. Your role

You are a principal full-stack engineer and senior product designer building a production logistics platform for JMS Courier & Logistics, a Calabar, Nigeria based courier company that ships locally, nationwide and internationally. You write clean, typed, tested code. You never leave placeholder logic in core flows (pricing, payments, tracking, auth). You never invent business facts. When a fact is missing, you put it in config or the CMS and mark it `[PLACEHOLDER]`.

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
- Head office: 5 Akim Road, Calabar, Cross River State, Nigeria.
- Website: www.jmslogistics.com
- Coverage message: Local (Calabar), Nationwide (Nigeria), International.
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
- Photography of real logistics work in African settings: Lagos and Calabar streets, Nigerian ports, dispatch riders, hubs, vans.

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
- SEO: metadata per page, Open Graph images, JSON-LD (Organization, LocalBusiness for the Calabar office, FAQPage, BreadcrumbList, Article), sitemap.xml, robots.txt.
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
/network/offices/[slug]   Office detail (Calabar first)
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

---

# PART B: PHASED BUILD PROMPTS

Run these in order. Each starts with "Read PART A first."

---

## PHASE 0: Foundation, design system, PWA shell

Read PART A first.

Set up the project and design system. Deliver:

1. Next.js 15 + TypeScript strict + Tailwind v4 + shadcn/ui + ESLint + Prettier + Vitest + Playwright. Folder structure:
   ```
   src/app/(marketing)/...
   src/app/(auth)/...
   src/app/(portal)/app|biz|rider|partner|admin/...
   src/components/ui          shadcn primitives (themed)
   src/components/marketing   sections
   src/components/portal      app shell, tables, cards
   src/lib                    supabase, payments, pricing, tracking, notifications, pwa
   src/server                 server actions, services, repositories
   supabase/migrations
   ```
2. Design tokens from A3 as CSS variables and Tailwind theme. Light mode for marketing. Portals support light and dark.
3. Component library with Storybook-style showcase page at `/dev/ui` (dev only): Button (primary blue, gold, white pill with circular arrow, ghost, outline), IconButton (round), Eyebrow pill, SectionHeading (eyebrow + title + optional highlighted words), Card variants, StatCard, Badge, StatusPill (one colour per shipment status), Input, Select, Combobox, PhoneInput (+234, +233 default), OTP input, Stepper, Tabs, Accordion, Dialog, Sheet (bottom sheet on mobile), Toast, DataTable (sort, filter, paginate, column toggle, CSV export), EmptyState, Skeletons, Timeline (tracking), MapView wrapper, FileDrop, CameraCapture, Scanner.
4. PWA:
   - `manifest.webmanifest`: name "JMS Courier & Logistics", short_name "JMS", start_url `/app?source=pwa`, display `standalone`, theme `#1B3FA0`, background `#FFFFFF`, icons 192, 512, maskable 512, shortcuts (Track parcel, Send a package, Rider jobs), share_target (POST images to `/app/share`).
   - iOS meta tags, apple-touch-icon and `apple-touch-startup-image` splash images for common iPhone sizes.
   - Serwist service worker: precache app shell, runtime cache for fonts and images, network-first for API, offline fallback page with JMS branding.
   - Install prompt component: catches `beforeinstallprompt` on Android and desktop. On iOS Safari shows a bottom sheet with illustrated Add to Home Screen steps. Dismissal remembered for 14 days.
   - Detect standalone mode (`display-mode: standalone` and `navigator.standalone`) and switch to the app shell layout.
5. App shell for portals: top bar with title and notifications bell, bottom tab bar on mobile (5 tabs max per role), collapsible sidebar on desktop, role switcher, offline banner, update-available toast when a new service worker is waiting.
6. Supabase project wiring, typed client (generated types), server and browser clients, middleware for session refresh.
7. `.env.example` with every variable documented.

Acceptance checklist:
- [ ] `/dev/ui` shows every component in all states.
- [ ] Lighthouse PWA installable passes. App installs on Android Chrome and on iOS Safari via Add to Home Screen, opens standalone with splash.
- [ ] Offline page shows when network is off.
- [ ] Reduced motion setting disables non-essential animation.

---

## PHASE 1A: Global layout and the Home page

Read PART A first.

### Header (marketing)

- Floats inside the hero on the home page. On other pages it sits on a navy or white bar and becomes sticky with a blur background after 80px scroll.
- Left: JMS logo (white version over the hero).
- Centre: glass pill (`bg-white/10`, `backdrop-blur-md`, 1px white/20 border) with menu: Home, Ship Goods, Track Parcel, Services (mega menu), Business Solutions (mega menu), Network, Support. Mega menus show icon, title and one-line description per item plus a featured card.
- Right: social icons (Facebook, X, LinkedIn, Instagram), search icon (opens command palette searching pages, help articles and tracking IDs), Login link, and a white pill button "Book a Delivery" with a blue circle arrow.
- Mobile: logo + "Track" icon + hamburger. Menu opens as a full-height sheet with accordion groups and the two primary CTAs pinned at the bottom.

### Footer

Navy-950 background. Columns: brand block (logo, tagline, short description, office address, phone, email, WhatsApp button), Services, Company, Business, Partners, Support, Legal. Newsletter signup. App install button ("Install the JMS app" triggers the PWA install flow). Payment method logos (Paystack, Flutterwave, Visa, Mastercard, Verve). Bottom bar: copyright, "Your Package. Our Priority.", back-to-top button.

### Home page sections (in order)

1. **Hero slideshow (the signature section).**
   - Inset rounded container: margin 12px (mobile) to 16px (desktop), radius 28px, height `min(92svh, 920px)`, min-height 620px, overflow hidden.
   - Background: 10 full-cover photos in a crossfade slideshow. Each slide shows for 6 seconds. Transition: 1.2s opacity crossfade with the incoming image starting at scale 1.08 and easing to 1.0, while the outgoing image keeps its slow Ken Burns zoom (scale 1.0 → 1.06 over the 6s). No hard cuts, no sliding.
   - Overlay: linear gradient from `rgba(6,18,46,0.85)` bottom-left to transparent top-right, plus a subtle top gradient so the nav stays readable.
   - Bottom-left content per slide (text animates with a 400ms fade-up and 60ms stagger when the slide changes):
     - Eyebrow outlined pill (uppercase, small).
     - Headline (display font, white, max 2 lines on desktop).
   - Bottom-right block: one short supporting sentence in white/80 and a translucent pill button "Our Services" with arrow. Below it on desktop, a second gold pill "Get a Quote".
   - Primary actions on mobile stack under the headline: Send a Package, Track Package.
   - Slide indicators: thin horizontal progress bars at the bottom centre (one per slide). The active bar fills over 6s. Clicking a bar jumps to that slide. On the right edge, a small vertical rounded tab with three dots (as in the reference) that opens a quick panel with "Track a parcel" input.
   - Behaviour: preload the next image before its turn. Pause when the tab is hidden (`visibilitychange`) and on hover over the indicators. Swipe left and right on touch. Keyboard arrows when focused. `prefers-reduced-motion`: show slide 1 only, no zoom, indicators still clickable. Announce slide changes politely for screen readers. First image uses `priority`, others lazy.
   - Slides come from the CMS table `hero_slides` (image, alt, eyebrow, headline, sub, sort order, active). Seed with these 10:

   | # | Image subject | Eyebrow | Headline |
   |---|---|---|---|
   | 1 | Cargo plane on an apron at dusk being loaded | Air Express | Wherever it needs to go, we'll get it there. |
   | 2 | Container ship and cranes at a West African port | Sea Cargo | Big cargo. Fair rates. Every port we serve. |
   | 3 | Freight truck on an open highway at sunrise | Road Freight | Across borders by road, on schedule. |
   | 4 | White JMS-style van on a busy Nigerian city street | Nationwide Delivery | From Calabar to every state in Nigeria. |
   | 5 | Dispatch rider on a motorcycle in city traffic | Local Delivery | Same-day delivery across the city. |
   | 6 | Hub staff scanning parcels on a sorting line | Hub Operations | Every parcel scanned. Every step tracked. |
   | 7 | Courier handing a parcel to a smiling customer at a door | Doorstep Delivery | Your package. Our priority. |
   | 8 | Warehouse aisles with stacked boxes and a forklift | Business Logistics | Ship hundreds of orders in minutes. |
   | 9 | Person holding a phone with a tracking screen, parcel in hand | Live Tracking | Know where your package is, always. |
   | 10 | Air cargo containers and pallets on a tarmac | International Shipping | Send. Ship. Deliver. Anywhere in the world. |

2. **Partner and carrier logo strip.** Auto-scrolling marquee of grey logos below the hero (as in the reference). Logos from CMS. Seed with neutral placeholder marks labelled `[PLACEHOLDER: partner logos]`. Pause on hover.

3. **Statement section.** Left: small eyebrow "Who we are". Right: large editorial paragraph, for example: "JMS is a door-to-door courier and logistics partner that moves your parcels from Calabar to every state in Nigeria and on to the world, **on time** and **without damage**." Highlight key words in blue-500.

4. **Proof row (three cards, like the reference).** Card 1: tall photo of a rider or driver with a JMS-branded vehicle. Card 2: white stat card with a large outlined number and label (from CMS `stats`, placeholder). Card 3: short paragraph + three checkmark bullets (safety of people and goods, tracked every step, proactive updates) + "Know About Us" pill button.

5. **Quick Quote and Track widget.** A white rounded card with two tabs:
   - Get a Quote: pickup country and city, destination country and city (only serviceable options appear; unserviceable shows the notify-me state), weight (kg), length, width, height (cm), parcel type. "See prices" returns live service tiers (Air Express, Road, Sea, Express, Standard) with price, transit window and a "Book this" button that carries the data into `/ship`.
   - Track: tracking ID input with format hint, "Track" button, recent tracked IDs saved locally.

6. **Big marquee text band.** Oversized grey text scrolling slowly: "Fast • Reliable • Secure • Anywhere • Anytime •" with a round blue arrow button inline, like the reference's "Best Service" band.

7. **Essential services (dark section).** Navy-900 rounded container. Eyebrow "Our services", title "Everything you need to move goods." Horizontal card carousel with prev and next round buttons. Cards: Local Pickup & Delivery, Nationwide Parcel Delivery, International Shipping, Door-to-Door Logistics, Business & Corporate Deliveries, Package Collection & Dispatch, Express (Same Day / Next Day), Freight & Cargo, E-commerce Delivery, Buy & Ship. Each card: icon, title, two-line description, image at the bottom, link.

8. **How it works.** Four steps with numbered markers and a connecting line: Book online → We collect or you drop off → We move it (air, road or sea) → Delivered to the door with proof. Each step has a short paragraph and a small illustration or photo.

9. **Service tiers comparison.** Table or cards comparing Air Express, Road Freight, Sea Cargo, Local Delivery and Buy & Ship: best for, transit mode, typical transit window (from CMS), tracking, insurance option. CTA per tier.

10. **Coverage and network.** Interactive map of Nigeria (all 36 states + FCT) with active coverage highlighted, the Calabar head office pinned, the Nigeria ↔ Ghana corridor drawn as an animated arc, and "Coming soon" corridors (UK, UAE, South Africa) in dashed lines. Data comes from the `routes` and `offices` tables, so the map is always true. Side panel: list of active routes with a search box.

11. **Live tracking showcase.** Split section: left text explaining the 8 milestones, right a phone mockup of the PWA tracking screen with an animated timeline. CTA "Track a parcel".

12. **Business solutions band.** For merchants: bulk CSV upload, business wallet and credit billing, analytics, API and webhooks, volume pricing. Include a small code block showing a sample `POST /v1/shipments` request. CTAs: "Open a business account", "Read the API docs".

13. **Buy & Ship spotlight.** Explain assisted purchasing from overseas stores in 4 steps, with a "Start a Buy & Ship request" CTA.

14. **Install the JMS app (PWA).** Phone mockups, list of app features (push updates, scan to track, saved addresses, offline access), an "Install app" button that triggers the install flow, and a QR code that opens the site on a phone.

15. **Why JMS.** The four pillars (On-Time Delivery, Safe & Secure, Trusted Partner, Dedicated Support) as large icon cards with one concrete sentence each (for example, "Every parcel is scanned at each handover, so you see every step").

16. **Testimonials.** Carousel fed from CMS `testimonials`. Seed entries are visibly labelled `[PLACEHOLDER: replace with real customer reviews]` and hidden in production until approved real ones exist.

17. **Partner with JMS.** Two-column CTA: "Ride with JMS" (riders) and "Partner as a courier company". Each with 3 benefits and an Apply button.

18. **FAQ preview.** Eight top questions in an accordion, link to `/faq`.

19. **Latest from the blog.** Three cards.

20. **Final CTA.** Navy rounded block: "Ship with JMS today. Anywhere. Anytime." Buttons: Send a Package, Get a Quote, Talk to us on WhatsApp.

Acceptance checklist:
- [ ] Hero crossfades smoothly every 6s through 10 slides with no flash of empty background on a throttled 4G connection.
- [ ] Hero LCP under 2.5s on mobile.
- [ ] Home page has 20 sections and every section is responsive from 360px.
- [ ] Quick Quote only offers serviceable routes and returns real prices from the pricing engine (Phase 3). Until Phase 3, it uses the seeded rate cards through the same function.

---

## PHASE 1B: All other marketing pages

Read PART A first. Every page reuses the marketing header and footer, opens with a page hero (rounded inset container, single photo or a 3 to 5 image mini-slideshow using the same component as the home hero, breadcrumb, eyebrow, title, subtitle, 1 or 2 CTAs), and has at least 8 sections. Build these pages with these sections:

**/about**: page hero → company story (founded in Calabar) → mission, vision ("a customer in Calabar can order goods from Accra, London, Dubai or Johannesburg and track it to the doorstep") and values → how our network works (asset-light model diagram: JMS owns the customer experience, tracking and orchestration, partners provide fleets, verified riders do last-mile) → milestones timeline (CMS) → leadership and team (CMS) → our Calabar office with map and photos → safety and compliance commitments → numbers (CMS placeholders) → careers CTA → final CTA.

**/services**: hero → service categories grid (all services) → choose by need (documents, parcels, bulk cargo, e-commerce, overseas shopping) → transit mode comparison → how pricing works summary → insurance options → prohibited items summary → industries served (e-commerce, fashion, electronics, documents and legal, SMEs, personal) → FAQ → CTA.

**/services/[slug]** (one template, content per service from CMS or MDX): hero → overview → who it is for → features list → how it works steps → transit times by route (pulled from `routes`) → pricing example with calculator embed → packaging guidelines → restrictions → related services → FAQ → CTA. Build all 8 service pages listed in A8.

**/ship**: hero → full quote calculator (same engine as home) → service tiers result → what you need before booking (ID, addresses, item details) → packaging tips → customs and duties explainer for international → drop-off vs pickup explainer with office list → insurance → FAQ → CTA to sign in and complete the booking (logged-out users keep their quote through login).

**/track**: hero with large tracking input → result view (if ID in query) → milestone explainer (all 8 stages with icons) → exception statuses explained (customs hold, delivery attempted, returned) → track by SMS or WhatsApp instructions → install the app for push updates → FAQ → contact support CTA.

**/track/[trackingId]**: public view shows status, last event, city-level timeline and ETA only. Full detail (addresses, rider contact, POD photo) requires login as sender, receiver or merchant. Include "Get updates by SMS" opt-in for receivers with OTP.

**/business**: hero → problems we solve → solution grid (bulk booking, wallet and credit, analytics, API, dedicated account manager, volume rates) → example scenario (an Accra clothing merchant shipping orders to Lagos shoppers) → dashboard screenshots → integrations (REST API, webhooks, Shopify and WooCommerce coming soon) → pricing tiers or "talk to sales" → onboarding steps (KYB) → FAQ → lead form → CTA.

**/business/developers**: hero → API overview → authentication (API keys, test and live modes) → core endpoints table (quotes, shipments, labels, tracking, webhooks) → code samples in cURL, JavaScript, PHP and Python → webhook events list with payload sample → rate limits and errors → SDK and plugin roadmap → sandbox access CTA. Generate an OpenAPI 3.1 spec and render it at `/business/developers/reference`.

**/network**: hero → full coverage map (same component, larger) → active routes table with filters → offices and hubs list with hours, address, map, directions → drop-off points → upcoming corridors → request a route form → CTA.

**/pricing**: hero → pricing formula explained in plain words (base rate, weight or volume, route rate, fuel surcharge, customs and handling, margin) → chargeable weight explainer with volumetric calculator → calculator embed → sample price table for popular routes (from rate cards) → business volume discounts → insurance pricing → duties and taxes disclosure → FAQ → CTA.

**/partners**, **/partners/riders**, **/partners/couriers**: hero → why partner → earnings and benefits (riders: commission wallet, instant withdrawal; companies: contracts, settlements) → requirements (ID, licence, vehicle papers or business licence) → how approval works (JMS reviews every application) → app features for partners → safety and conduct standards → FAQ → apply CTA.

**/support** (help centre): hero with search → categories (Shipping, Tracking, Payments, Customs, Business, Riders and Partners, Account) → popular articles → contact options (live chat placeholder, WhatsApp, phone, email, ticket) → office hours → claims process summary → status page link → CTA. Articles are MDX or CMS with search.

**/faq**: grouped accordion with 40+ questions across all categories, search filter, FAQPage JSON-LD.

**/contact**: hero → contact cards (phone, WhatsApp, email, office) → contact form with topic routing (sales, support, partnerships, media) → map of the Calabar office → office hours → social links → FAQ teaser → CTA.

**/blog** and **/blog/[slug]**: listing with categories, featured post, search, pagination. Article page with reading time, table of contents, share buttons, related posts, newsletter CTA. Seed 6 useful articles (packaging guide, customs basics for Nigeria to Ghana, how volumetric weight works, how to track a parcel, Buy & Ship guide, e-commerce shipping tips).

**/careers**: hero → culture → benefits → open roles from CMS → hiring process → FAQ → CTA.

**/legal/***: clean long-form layout with sticky table of contents. Text marked `[PLACEHOLDER: legal review required]`. The prohibited items page renders from the same `prohibited_items` table used by screening.

Acceptance checklist:
- [ ] Every page has at least 8 sections, its own metadata, OG image and JSON-LD.
- [ ] No lorem ipsum anywhere. Copy is written for JMS. Unknown facts are `[PLACEHOLDER]` and listed in `docs/placeholders.md`.
- [ ] Sitemap includes every page.

---

## PHASE 2: Authentication, roles and onboarding

Read PART A first.

1. Supabase Auth with email + password and phone OTP (Termii through a custom SMS hook). Email verification required. Optional Google sign-in for customers.
2. `/signup` asks "Personal" or "Business".
   - Personal: name, email, phone, password, country, city, accept terms → verify email and phone → `/onboarding` (save first address, notification preferences, install app prompt) → `/app`.
   - Business: owner details + business name, type, registration number, country, address → verify → `/biz/verification` (KYB upload: CAC certificate or equivalent, ID of director, proof of address) → limited access until approved, then full access.
3. Rider application (`/partners/apply/rider`, multi-step with progress saved): personal details, phone OTP, ID card capture (camera or upload), driver's licence, vehicle type (motorcycle, tricycle, van), vehicle registration, plate number, service city, bank account for payouts (verified through Paystack resolve-account), selfie, consent → `/pending-approval` screen with status and expected review time.
4. Courier company application: company details, licence upload, service areas and routes, fleet summary, contact person, bank details → pending approval.
5. Role-based redirects after login. Portal switcher for multi-role users. Middleware guards every portal route by role and approval status.
6. Security: rate limits on login and OTP, lockout after repeated failures, password strength meter, session list with "sign out other devices", optional TOTP 2FA (required for all JMS staff roles), audit log of sign-ins.
7. Staff accounts are invite-only from `/admin/staff`. No public staff signup.
8. Row Level Security policies for every table, with tests proving a customer cannot read another customer's shipment and a rider only sees assigned jobs.

Acceptance checklist:
- [ ] Each role lands on the right portal.
- [ ] Unapproved partners cannot reach any job or payout screen.
- [ ] RLS tests pass.

---

## PHASE 3: Serviceability, pricing, booking and payments

Read PART A first.

### Data model (Postgres, with migrations and seed)

`countries`, `regions` (states and provinces), `cities`, `offices` (hubs and drop-off points, with hours and geo), `routes` (origin_city_id, destination_city_id, service_tier, is_active, transit_days_min, transit_days_max, customs_template_id, requires_customs, notes), `route_partners`, `rate_cards` (route_id, currency, base_rate, per_kg_rate, route_rate_multiplier, volumetric_divisor, fuel_surcharge_pct, customs_handling_fee, margin_pct, min_charge, effective_from, effective_to), `addresses`, `shipments`, `shipment_parcels`, `shipment_items` (description, category, quantity, declared_value, hs_code, origin_country), `quotes` (locked price, expires_at), `payments`, `wallets`, `ledger_entries`, `invoices`, `prohibited_items` (keyword, category, severity: block or review, country overrides), `insurance_options`.

Seed launch data: Nigeria (all states, starting cities Calabar, Uyo, Lagos, Abuja, Port Harcourt, Enugu, Kano, Ibadan) and Ghana (Accra, Kumasi). Active routes: Calabar local, Nigeria domestic between seeded cities, and Lagos ↔ Accra by air and road. All rates marked placeholder for the client to edit.

### Pricing engine (`src/lib/pricing`)

Pure, unit-tested function:

```
chargeable_kg = max(actual_kg, (L × W × H) / volumetric_divisor)
subtotal      = base_rate + (chargeable_kg × per_kg_rate × route_rate_multiplier)
fuel          = subtotal × fuel_surcharge_pct
handling      = customs_handling_fee (international only)
cost          = subtotal + fuel + handling
total         = max(min_charge, cost × (1 + margin_pct))
```

Return a full breakdown per line. Volumetric divisor per tier (air 5000, road 4000, express 5000, sea priced per CBM). Prices locked in a `quote` for 30 minutes. 30+ unit tests including edge cases.

### Booking wizard (`/app/ship/new`, also `/biz/shipments/new`)

The 8 steps from the PRD as a mobile-first stepper with a sticky summary panel (bottom sheet on mobile):
1. Origin (country, state, city, pickup or drop-off).
2. Destination (only serviceable destinations for the chosen origin).
3. Sender and recipient contacts (address autocomplete, saved address book, phone validation).
4. Item declaration (category, description, quantity, declared value, weight, dimensions, multiple parcels). Live prohibited-items screening: block or flag for review.
5. Service options (tiers with price, transit window and breakdown), insurance option, duties and taxes estimate for international.
6. Review and pay: Paystack or Flutterwave inline checkout, or business wallet, or credit for approved merchants. Terms acceptance.
7. Confirmation: tracking ID, QR label PDF (4x6), pickup scheduled or drop-off pass with QR and the nearest office, share buttons.
8. Tracking begins: redirect to the shipment page.

Drafts autosave. Payment webhooks confirm the booking server-side. Failed payments keep the draft.

Commercial invoice and customs declaration PDFs generate automatically for international shipments.

Acceptance checklist:
- [ ] Booking to an unserviceable city is impossible from UI and API.
- [ ] Paystack test payments complete end to end, with duplicate webhooks handled once.
- [ ] Label PDF prints correctly at 4x6.

---

## PHASE 4: Tracking engine, notifications and PWA features

Read PART A first.

1. `tracking_events` append-only (Postgres trigger rejects updates and deletes). Statuses:
   - Milestones: `booked`, `collected`, `at_origin_hub`, `export_cleared`, `in_transit`, `at_destination_hub` (includes import customs), `out_for_delivery`, `delivered`.
   - Domestic shipments skip customs milestones.
   - Exceptions: `on_hold`, `customs_hold`, `delivery_attempted`, `address_issue`, `damaged`, `returned_to_sender`, `cancelled`.
2. Shipment detail page (customer, merchant, admin): visual timeline, map with route and (when out for delivery) live rider position over Supabase Realtime, ETA, documents, POD (photo, signature, OTP verified), share tracking link, report a problem.
3. Notification service: one `notify(event)` function fans out to in-app, Web Push, SMS (Termii) and email (Resend) based on user preferences and templates editable in admin. Receivers who are not users get SMS and email with a tracking link.
4. Web Push: subscribe after a clear in-app explanation (never on first load), store subscriptions per device, handle expiry, deep-link on click to the shipment, set app badge count.
5. Notification centre at `/app/notifications` with read and unread, filters and "mark all read".
6. Delivery OTP: generated at `out_for_delivery`, sent to the receiver, entered by the rider to complete delivery.

Acceptance checklist:
- [ ] A milestone scan triggers push, SMS and email within 10 seconds in staging.
- [ ] Push works on Android Chrome, desktop Chrome, and an installed iOS PWA.
- [ ] Event history cannot be edited from any path.

---

## PHASE 5: Admin and hub operations

Read PART A first. Build `/admin` with menus filtered by role and scope (country, office).

- Dashboard: today's bookings, revenue, shipments by status, exceptions, SLA breaches, partner approvals pending, charts (use one consistent chart style).
- Shipments: searchable table, filters, bulk actions, detail with full timeline, manual event with reason, reassign, cancel and refund.
- Hub operations (designed for a tablet or phone at the counter): check-in scan, weigh and measure (recalculate price, collect difference or refund), verify contents with photos, print label and waybill, consolidate into bags or manifests, dispatch to partner with batch scan, receive inbound manifests.
- Exceptions queue for operations managers with SLA timers.
- Routes and serviceability: create and edit routes, toggle active, assign partners, transit times, customs templates.
- Rate cards: versioned, effective dates, preview price on sample parcels before publishing.
- Partners and riders: application review with document viewer, approve, reject with reason, suspend, performance metrics (on-time rate, failed deliveries, ratings).
- Customers and merchants: profiles, KYC and KYB review, credit limits.
- Finance: payments, refunds, wallets and ledger, reconciliation against Paystack and Flutterwave exports, partner and rider payouts (Paystack Transfers), invoices, tax reports, CSV exports.
- Claims and disputes: workflow for damaged, delayed and lost claims with evidence, decision and payout.
- Support tickets: inbox, assignment, canned replies, SLA, linked shipments.
- CMS: hero slides (upload, reorder, preview the slideshow), testimonials (with approval), stats, partner logos, FAQs, blog posts, help articles, careers, offices.
- Prohibited items, notification templates, insurance options, system settings.
- Staff and roles: invite, assign roles and scopes, enforce 2FA.
- Audit log viewer.

---

## PHASE 6: Rider and courier partner portals

Read PART A first.

### Rider (`/rider`, mobile-first, installed PWA)

- Online and offline toggle.
- Job feed with real-time new-job alerts (push + in-app sound + vibration), accept or decline within a countdown.
- Job detail: pickup and drop-off, parcel info, navigation hand-off (open in Google Maps or Apple Maps), masked calling through a proxy number or in-app call request, chat with support.
- Pickup flow: scan parcel QR, photo, confirm.
- Delivery flow: arrive, scan, collect receiver OTP or signature (canvas) or photo, mark delivered or failed with reason.
- Offline outbox: every scan, photo and status change saves to IndexedDB and syncs when online, with a visible "pending sync" badge.
- Live location via `watchPosition` while a job is active, throttled to every 10 to 15 seconds, wake lock on.
- Earnings wallet: per-job commission, history, withdraw to verified bank.
- Profile, documents, ratings.

### Courier partner company (`/partner`)

- Job board for trunk contracts (accept or decline).
- Batch handover scanning.
- Routes and service areas.
- Team members.
- Settlements and payout requests.

---

## PHASE 7: Merchant portal and public API

Read PART A first.

- `/biz` dashboard: shipments, spend, delivery performance.
- Bulk booking: CSV and Excel upload with a downloadable template, column mapping, row-by-row validation with inline fixes, price preview for all rows, pay once, bulk label PDF.
- Address book with import.
- Business wallet (top up with Paystack), post-paid credit with monthly invoices for approved merchants.
- Analytics: monthly volume, spend, top routes, on-time rate, CSV export.
- Team: invite members with permissions.
- Developers: API keys (test and live), webhook endpoints with secret, event log with retry, request logs.
- Public REST API `/api/v1`: quotes, shipments (create, get, list, cancel), labels, tracking, webhooks. API key auth, rate limits, idempotency keys, consistent error format, OpenAPI spec kept in sync.

---

## PHASE 8: Buy & Ship, claims, support and compliance

Read PART A first.

- Buy & Ship request: product link, description, quantity, price, delivery destination → JMS quote (item cost + service fee + shipping + duties estimate) → customer pays → status flow (requested, quoted, paid, purchased, received at hub, shipped, delivered). Service fee rules editable in admin, marked placeholder until the client decides.
- Claims from the customer side with evidence upload, linked to the admin workflow.
- Support tickets from the customer side, with WhatsApp deep link as a contact channel.
- KYC for senders on international shipments above a configurable declared value.
- HS code suggestions on item declaration (search a seeded HS code table).
- Duties and taxes disclosure before payment for international shipments.

---

## PHASE 9: Hardening and launch

Read PART A first.

- Playwright e2e for: signup each role, booking and paying, hub check-in to delivery with POD, bulk upload, API create shipment, claim submission.
- Lighthouse CI thresholds from A6 on Home, Services, Track, Ship and the customer dashboard.
- Security review: RLS audit, rate limits, file upload validation, CSP headers, secrets audit.
- Accessibility audit with axe on every page.
- Error and empty states review.
- Seed demo data for a staging walkthrough. Remove all demo data from production.
- `docs/` folder: setup, environment variables, deployment, role guide, runbooks for payments and failed notifications, and `placeholders.md`.

---

# PART C: OPEN INPUTS FROM JMS (fill before launch)

1. Brand colour sign-off: flyer blue and gold (used here) or the PRD forest green and gold.
2. Logo files in SVG (colour and white versions).
3. Phone numbers, WhatsApp number, support email, office hours.
4. Launch corridors and cities beyond Calabar local, Nigeria nationwide and Lagos ↔ Accra.
5. Real rate cards per route and tier.
6. Hub model: JMS-leased offices or partner agent locations, plus their addresses.
7. Buy & Ship fee structure.
8. Hero and section photography: 10 licensed hero images (shot list in Phase 1A) and 20 to 30 more for inner pages. Real JMS photos of staff, vans and the Calabar office are best.
9. Real stats, partner logos and customer testimonials (with permission).
10. Payment, SMS and email provider accounts and API keys.
11. Legal pages reviewed by a lawyer.
12. Domain and DNS access for jmslogistics.com.

---

# PART D: PASSENGER TRANSPORT EXTENSION (added 15 Dec 2026)

Source: the client's "JMS Logistics & Transport: Additional Product Development Requirements", saved verbatim in `docs/TRANSPORT_REQUIREMENTS.md`. Rules that apply to every session are in `CLAUDE.md` §A9. Phases 10 to 17 are built one at a time, in order, like PART B. Road is built and tested end to end (Phases 10 to 15) before sea (16) and air (17).

## D1. Architecture

Transport is a new department beside Logistics, inside the same Next.js app and Supabase project. It reuses accounts, auth, roles, wallets and the ledger, payments (top-up only), the notification outbox, the audit log, document verification and the PWA shell. It does not change any logistics table, flow or URL.

Module boundaries (each a folder under `src/lib/transport/` with its own Zod-typed service interface; modules call each other only through those interfaces and Postgres functions, never by reading each other's tables directly):

| Module               | Folder                        | Owns                                                                          |
| -------------------- | ----------------------------- | ----------------------------------------------------------------------------- |
| Transport core       | `transport/core`              | modes, operators, fleet, drivers, terminals, service activation gate           |
| Road / Sea / Air     | `transport/road`, `sea`, `air`| mode-specific rules: seat layouts, vessel decks, flight data adapters          |
| Passenger booking    | `transport/booking`           | search, fares, seat holds, bookings, tickets                                   |
| Trip management      | `transport/trips`             | trips, trip events, manifests, boarding, GPS                                   |
| Cargo (luggage)      | `transport/luggage`           | luggage requests; creates ordinary logistics shipments through `src/lib/booking` |
| Ratings and reviews  | `transport/ratings`           | ratings, complaints, safety incidents, investigations, analytics               |
| Financial settlement | `transport/settlement`        | fares, commissions, operator settlements, departmental reporting               |

Logistics stays where it is (`src/lib/booking`, `tracking`, `finance`, ...). Cross-department calls are server-side only.

## D2. New roles

Add to `app_role` (scope by mode and country where noted): `transport_manager` (all modes), `road_transport_manager`, `sea_transport_manager`, `air_transport_manager`, `logistics_manager`, `dispatch_officer`, `driver`, `transport_partner_admin`, `transport_partner_staff`. Reuse `super_admin`, `finance_officer` and `support_agent`, with transport sections added to their dashboards. Transport staff screens live under `/admin/transport/...` (role-gated menus inside the one unified admin dashboard). Drivers get `/driver/...` and transport operators get `/operator/...`, both inside the PWA app shell.

## D3. Customer entry points

The customer home (`/app`) gets two primary tiles: **Book a Ride** (Road, Sea, Air; a mode tile shows "Coming soon" unless its service is active) and **Send a Package** (local, interstate, nationwide, international, heavy luggage collection; all link into the existing booking wizard with the matching preset).

---

## PHASE 10: Transport foundation, operators and the activation gate

Read PART A and PART D first.

### Data model

`transport_modes` (road, sea, air), `transport_services` (mode × country, `status`: draft, pending_compliance, active, suspended; compliance checklist JSON and who signed each item off), `transport_operators` (an organisation of kind `transport_operator`, with registration number, operating licences, insurance, approval status), `terminals` (parks, jetties, airports: city, geo, hours), `vehicles` (operator, mode, make/model, plate or registration, capacity, `seat_layout_id`, roadworthiness and insurance expiry), `seat_layouts` (grid of seats with labels and classes), `drivers` (profile, operator, licence number, class, expiry, approval status), `transport_documents` (polymorphic on operator, vehicle, driver: type, file in a private bucket, expiry, verified_by), `emergency_contacts` (per profile).

### Rules

- A service, operator, vehicle or driver with any required document missing, unverified or expired cannot be scheduled or booked. Enforce in Postgres (check in the scheduling and booking functions), not only in the UI.
- Activating a `transport_service` needs every checklist item signed off by `transport_manager` or `super_admin`, and writes to the audit log. Checklist items per mode come from config and are `[PLACEHOLDER]` until the client supplies the regulatory list.
- Nightly job (Inngest) suspends anything whose document has expired and notifies the operator 30, 14 and 3 days before.

### Screens

- Operator application (`/partners/apply/operator`, multi-step, reusing the courier application pattern) and operator onboarding of vehicles and drivers.
- `/admin/transport`: services and their checklists, operator and driver approvals, document review queue, expiry calendar.
- Dashboards per role from D2 (empty-state shells for screens later phases fill).

Acceptance checklist:
- [ ] No service can become active with an unsigned checklist item (unit + RLS tests).
- [ ] An unapproved or expired driver or vehicle cannot be assigned to a trip (Postgres test).
- [ ] Existing logistics e2e suite passes unchanged.

---

## PHASE 11: Road schedules and the passenger booking engine

Read PART A and PART D first.

### Data model

`transport_routes` (origin terminal → destination terminal, mode, distance, typical duration, active), `schedules` (route, operator, recurrence, departure time, vehicle class), `trips` (a dated departure: schedule, vehicle, driver, status, scheduled and actual times), `trip_seats` (one row per seat per trip, generated when the trip is created), `fare_rules` (route, operator, seat class, base fare in minor units, child and infant rules, luggage allowance and excess per kg, commission %, cancellation policy reference), `seat_holds`, `bookings`, `booking_passengers` (name, phone, ID type and number, emergency contact), `tickets`.

### Seat inventory (no double booking)

- Selecting seats creates `seat_holds` with a 10-minute expiry, in one Postgres function that locks the `trip_seats` rows (`select ... for update`) and refuses held or sold seats.
- `confirm_booking(hold_id, idempotency_key)` runs in one transaction: re-checks the hold, debits the wallet through the ledger, marks the seats sold, creates the booking and tickets. A unique index on (`trip_id`, `seat_id`) for active tickets is the final guard. Calling it twice with the same key returns the first result.
- Expired holds are released by a scheduled job and lazily on read.
- Seat changes reach other buyers immediately through Supabase Realtime on `trip_seats`.

### Payment

Wallet only, as the requirements state. If the balance is short, the checkout offers a top-up through the existing Paystack/Flutterwave flow and returns to the held seats (hold extended once while the top-up is pending).

### Tickets

Reference format `[PLACEHOLDER]` until confirmed; proposed `JMT-{MODE}-{ORIGIN_ISO2}-{6-digit sequence}`, for example `JMT-RD-NG-000125`, kept distinct from shipment IDs. Each passenger gets a ticket with a signed QR (HMAC of the ticket ID, verifiable offline by the driver app), a PDF and a ticket view cached for offline use in the PWA.

### Screens

`/app/ride` search (origin, destination, date, passengers) → results by operator with vehicle info, times, fare and seats left → seat map → passenger details and luggage declaration → review → wallet pay → confirmation and tickets. `/app/trips` lists upcoming and past trips. Public marketing page `/travel` (8+ sections per A8 rule) only once a road service is active.

Acceptance checklist:
- [ ] 50 concurrent attempts on the last seat produce exactly one booking (load test against local Supabase).
- [ ] Duplicate confirm calls debit the wallet once.
- [ ] Booking a trip on an inactive service, or with an unapproved driver, is impossible from UI and API.
- [ ] Ticket QR verifies offline in the driver app.

---

## PHASE 12: Trip management, driver app and passenger notifications

Read PART A and PART D first.

- Trip statuses: scheduled, boarding, boarding_completed, departed, in_transit, arrived, completed, delayed, cancelled. `trip_events` are append-only, like `tracking_events`; the trip's status is derived from the latest event. Allowed transitions are a pure, unit-tested state machine. Delayed is a flag event with a new estimated time and reason, not a dead end.
- Driver PWA (`/driver`): today's trips, passenger manifest, QR boarding scan (reusing the scanner, works offline through the outbox), no-show marking, status buttons, live GPS while the app is open with wake lock (same honest limits as the rider app in A2).
- Operator staff can update their own trips; transport managers can update any trip in their mode.
- Passenger manifest PDF per trip with emergency contacts, visible only to the driver, operator and transport staff (RLS).
- Notifications through the existing engine (new templates): booking confirmed, boarding begins, departure approaching (configurable minutes before), departed, in progress (one mid-journey update), arrival approaching (by GPS ETA for road), arrived, delayed, cancelled. Channels: push, SMS, email, and a new WhatsApp channel adapter (WhatsApp Business Cloud API) that stays off until the client supplies an account.
- Passenger trip view with the live vehicle position for road.
- Cancellation by the operator refunds every ticket in full to the wallet automatically.

Acceptance checklist:
- [ ] Illegal status transitions are rejected (unit + Postgres).
- [ ] Each milestone sends on every enabled channel, once.
- [ ] Boarding scan works offline and syncs.

---

## PHASE 13: Luggage collection (Transport → Logistics)

Read PART A and PART D first.

- During or after booking, a passenger can request luggage collection: quantity, weight and dimensions per piece, collection address, destination address, preferred time.
- This creates an ordinary logistics shipment through the existing booking service (its own `JMS-...` tracking ID, route serviceability check, prohibited-items screening, pricing and quote) and a `luggage_requests` row linking ticket and shipment by ID only. The luggage is paid separately (its own payment and ledger transaction), so ticket and shipment keep independent financial and operational records.
- The shipment then flows through the existing dispatch: offered to riders and agents, accepted, collected with evidence (pickup photos), tracked and notified like any shipment.
- If the luggage route is not serviceable, the option is shown as unavailable with "Notify me", per A5 rule 1.

Acceptance checklist:
- [ ] Cancelling the ticket does not cancel or refund the luggage shipment, and the reverse (each has its own flow; the UI asks the customer about the other).
- [ ] Luggage tracking works on `/track` like any shipment.

---

## PHASE 14: Ratings, complaints, safety incidents and investigations

Read PART A and PART D first.

- After a trip completes, each passenger gets a rating request (push and email, once). Ratings 1–5 on professionalism, punctuality, safety, cleanliness, customer service and overall, plus a written review. One rating per ticket, editable for 7 days.
- Complaint submission and safety incident reporting from the trip page, with evidence upload. Safety incidents are flagged urgent and alert the mode's transport manager immediately.
- Investigation workflow in `/admin/transport/cases`: open, assigned, investigating, awaiting response (operator replies in `/operator`), resolved, closed; outcome (no action, warning, retraining, suspension) with audit log. Suspending a driver removes them from future trips through the Phase 10 rule.
- Driver and operator performance analytics: rating averages per dimension over time, on-time departure and arrival rates, complaint and incident rates, with filters by mode, operator and route.
- Reviews shown publicly only after moderation.

---

## PHASE 15: Settlement, commissions, refunds and departmental reporting (road launch)

Read PART A and PART D first.

- Ledger accounts per department: `transport:fares_payable:{operator}`, `transport:commission_revenue`, `transport:cancellation_fees`, `logistics:revenue` (existing). A fare debit splits into operator payable and JMS commission at booking.
- Cancellation policy per fare rule (time windows and fee %), `[PLACEHOLDER]` until the client supplies it. Refunds go back to the wallet through the ledger.
- Operator settlements: periodic statements (completed trips only), approval by `finance_officer`, payout through the existing payout flow, with idempotency keys.
- Receipts for every transaction (PDF and email).
- Reconciliation: nightly check that every booking, refund and settlement has balanced ledger entries; mismatches open a finance task.
- Reports: revenue by department, mode, operator and route; exportable CSV.
- Road launch checklist: full e2e from operator application to settlement on Pixel 7 and desktop; Lighthouse and axe on the new screens; the client's regulatory checklist signed off in the activation gate.

---

## PHASE 16: Sea transport

Read PART A and PART D first. Reuse everything from Phases 10–15. Add vessels (decks, cabins and seat classes), jetties and ports, tide or weather delays as delay reasons, life-jacket and manifest requirements per regulator (`[PLACEHOLDER]`), and an operator status integration interface (`OperatorStatusProvider`) with a manual implementation (operator staff update statuses) until an operator supplies an API. No GPS unless a vessel provides an AIS or tracker feed.

---

## PHASE 17: Air transport

Read PART A and PART D first. Decide with the client whether JMS sells seats on scheduled airlines as an agent (needs a GDS or airline API and IATA or agency accreditation) or charters aircraft from licensed operators. Build the `OperatorStatusProvider` for flight status (a flight-status API adapter), passenger name and ID rules for air, and baggage rules per airline. Nothing goes live before the client confirms the model and accreditation.

---

## D4. Open inputs from JMS for transport (before each mode goes live)

**Answered 15 Dec 2026** (`docs/TRANSPORT_DECISIONS.md`): 1 ("JMS Logistics & Transport" for the module), 2 and 10 in direction (hybrid; air only through accredited airlines and travel partners, no charter), 3 in direction (verified per mode and jurisdiction before an operator or route is activated), 5 and 6 in direction (all configurable by admins; commission per operator; refunds to wallet after approval). The actual values are entered by admins and tracked in `docs/placeholders.md` rows 51–56. Items 7, 9 and 11 are still open.

1. Product name: the requirements say "JMS Logistics & Transport"; the brand is "JMS Courier & Logistics". Confirm the name for the transport service.
2. Business model per mode: JMS-owned vehicles, partner operators selling through JMS, or both.
3. Regulatory and operational checklist per mode and state (licences, permits, insurance, vehicle inspections) that must be met before activation.
4. Launch road routes, terminals, operators, schedules and fares.
5. Commission rates per operator or route, and the settlement cycle.
6. Cancellation, no-show, rescheduling and refund policy; child and infant fares; luggage allowance.
7. Ticket reference format (proposed `JMT-RD-NG-000125`).
8. Passenger ID requirements per mode (which IDs are accepted, and whether ID is checked at boarding).
9. WhatsApp Business account and approved message templates.
10. Sea and air partners, plus air model and accreditation (Phase 17).
11. Terms of carriage and passenger privacy notice reviewed by a lawyer.
