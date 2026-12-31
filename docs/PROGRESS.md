# Build progress

Phases from `docs/BUILD_PROMPT.md` (PART B), built in order. Each phase must pass its checklist before the next starts.

| Phase                                         | Status                                                                                    |
| --------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 0. Foundation, design system, PWA shell       | **Done** (13 Dec 2026), with the device checks noted below still to do                    |
| 1A. Global layout and Home page               | **Done** (13 Dec 2026); Lighthouse mobile performance below target, see below             |
| 1B. Other marketing pages                     | **Done** (13 Dec 2026)                                                                    |
| 2. Auth, roles, onboarding                    | **Done** (14 Dec 2026)                                                                    |
| 3. Serviceability, pricing, booking, payments | **Done** (14 Dec 2026); provider test-key run pending                                     |
| 4. Tracking, notifications, PWA features      | **Done** (15 Dec 2026); live-provider and device acceptance checks pending                |
| 5. Admin and hub operations                   | **Done** (14 Dec 2026)                                                                    |
| 6. Rider and partner portals                  | **Done** (15 Dec 2026), gaps closed in the Phase 6 review below                           |
| 7. Merchant portal and public API             | **Done** (15 Dec 2026); staging run with real keys pending                                |
| 8. Buy & Ship, claims, support, compliance    | **Done** (15 Dec 2026); fee rule and KYC threshold need client sign-off                   |
| 9. Hardening and launch                       | **Built** (15 Dec 2026); needs keys, PART C inputs and the staging walkthrough            |
| 10. Transport foundation and activation gate  | **Built** (15 Dec 2026); checklist items are [PLACEHOLDER] until the client confirms them |
| 11. Road schedules and passenger booking      | **Built** (15 Dec 2026); needs real routes, fares and commission                          |
| 12. Trip management, driver app, notices      | **Built** (15 Dec 2026); WhatsApp needs a Meta template and keys                          |
| 13. Luggage collection                        | **Built** (15 Dec 2026)                                                                   |
| 14. Ratings, complaints, investigations       | **Built** (15 Dec 2026)                                                                   |
| 15. Settlement and reporting (road launch)    | **Built** (15 Dec 2026); settlement cycle is a client decision                            |
| 16. Sea transport                             | Engine ready (layouts, documents, gate); needs the sea compliance list                    |
| 17. Air transport                             | Engine ready (flight status sync); needs the client's air model decision                  |

## Phase 0 checklist

| Item                                                                    | Result                                | How it was verified                                                                                                                                                                                                                                                                                     |
| ----------------------------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/dev/ui` shows every component in all states                           | Pass                                  | 14 sections (buttons, cards, status pills, forms incl. phone/OTP/combobox, stepper, tabs, accordion, dialog, sheet, toasts, data table with data/loading/empty/error, empty/skeleton states, timeline, map, file drop, camera, scanner, PWA). e2e `dev-ui.spec.ts`, plus screenshots in light and dark. |
| PWA installable                                                         | Pass (Chrome)                         | Lighthouse 12+ no longer has a PWA category, so e2e asks Chrome directly (`Page.getInstallabilityErrors`): no errors apart from `in-incognito`, which comes from the test browser profile. Manifest, icons, iOS meta tags and 12 splash images are also checked.                                        |
| Installs on Android Chrome and iOS Safari, opens standalone with splash | **Not yet verified on a real device** | Needs an HTTPS URL (Vercel preview or a tunnel) and a physical Android phone and iPhone. Steps are in `README.md` → "Testing the PWA".                                                                                                                                                                  |
| Offline page shows when the network is off                              | Pass                                  | e2e: page controlled by the service worker, then offline, then navigate to an unvisited URL: the branded `/~offline` page appears.                                                                                                                                                                      |
| Reduced motion disables non-essential animation                         | Pass                                  | e2e: with `prefers-reduced-motion: reduce` transitions compute to ~0s; without it they run. `MotionConfig reducedMotion="user"` covers `motion` animations.                                                                                                                                             |

Other Phase 0 results: 77 unit tests (including WCAG AA contrast for every brand colour pair and status pill) and 28 e2e tests on Pixel 7 and desktop Chrome pass. The iPhone (WebKit) e2e project runs in CI only, because Playwright's bundled browsers don't support macOS 12, the development Mac's OS; locally, set `E2E_SYSTEM_CHROME=1` to use the installed Chrome.

## Decisions made in Phase 0

- **Build uses webpack:** `next build` doesn't use `--turbopack`, because Serwist builds the service worker with webpack. Dev still uses Turbopack, with the service worker turned off.
- **Service worker updates wait for the user:** the "Reload" button on the update toast applies an update. The page never reloads by itself, including when a service worker installs for the first time.
- **Dark mode is for portals only:** the `.dark` class goes on `<html>` only inside portal layouts, and is removed when the user leaves a portal. The marketing site is always light.
- **Portal dev preview:** without Supabase or a signed-in user, `next dev` shows every portal under a visible "Dev preview" banner. On a production build this needs `PORTAL_DEV_PREVIEW=true`, and it never works on Vercel production. Auth guards replace it in Phase 2.
- **`radix-ui` is in `optimizePackageImports`:** without it, a single `<Slot>` loaded every Radix primitive. Fixing it cut home page JS from 200 kB to 115 kB.
- **Roles are read from `app_metadata.roles` only:** that field can only be written with the service role. `user_metadata` can be edited by users, so it is never trusted.

## Phase 1A checklist

| Item                                                                                      | Result       | How it was verified                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hero crossfades every 6s through 10 slides with no empty-background flash on throttled 4G | Pass         | A slide only becomes current once its image layer is mounted and decoded (`slideshow-state.ts`, 10 unit tests). While the next image loads, the current slide stays up. The timer is the progress bar's CSS animation, so pausing (hidden tab, hover, keyboard focus, pause button) can't drift. e2e: autoplay reaches slide 2, indicators jump, reduced motion stays on slide 1. |
| Hero LCP under 2.5s on mobile                                                             | Pass (local) | Lighthouse mobile on a production build: LCP 2.0–2.3s in most runs; one noisy run on this Mac reached 3.8–4.7s. Re-check in Lighthouse CI on stable hardware.                                                                                                                                                                                                                     |
| 20 sections, responsive from 360px                                                        | Pass         | e2e counts 20 sections on Pixel 7 and desktop, and checks for no horizontal overflow at 360px. Overflow also checked at 390, 768 and 1024. Screenshots reviewed at 390 and 1440.                                                                                                                                                                                                  |
| Quick Quote offers only serviceable routes and prices through the engine                  | Pass         | Options come from `quoteFormOptions` (active routes only; unit tests). The server action runs `quoteShipment` → `calculatePrice` on the seeded rate cards (36 engine tests, 5 quote-service tests). e2e: Calabar → Lagos shows ₦ prices with "Book this" carrying the data to `/ship`; Accra is not offered from Calabar; Lagos → Accra shows international tiers.                |

Other Phase 1A results: 155 unit tests and 53 e2e tests pass (6 viewport-specific skips). Lighthouse mobile: Accessibility 100, SEO 100, Best Practices 96 (only console 404s from prefetching Phase 1B pages that don't exist yet), **Performance 47–66**.

**Performance is below the 90+ bar in A6.** What was fixed: the coverage-map route animation repainted the whole map every frame (about 4s of main-thread work per 6s on a throttled phone). It now runs in its own layer and pauses off screen. The FAQ uses native `<details>`, and every section hydrates in its own Suspense boundary. What remains is hydration of a 2,500-node page, style/layout work, and decoding the hero photos. Next steps, to take up before launch (Phase 9 at the latest):

- Load the below-the-fold client islands (quote form, route list, newsletter) only when they scroll into view. This also drops Zod and React Hook Form from the initial bundle (about 50 kB).
- Render the tier comparison once rather than as both a table and cards (about 200 DOM nodes).
- Measure in Lighthouse CI on stable hardware; this Mac swings ±20 points between identical runs.

## Decisions made in Phase 1A

- **Supplied assets:** JMS's logo PNGs (`public/images/logo`) and 10 hero photos (`public/images/hero`) are used as delivered. Each hero photo matches one shot in the Phase 1A list. `pnpm brand:assets` makes trimmed web copies of the logo without changing the artwork. The labelled stand-in photos from earlier in the phase were deleted.
- **CMS content:** marketing content is read from Supabase with the anon key and no cookies, so the home page is static (revalidated every 5 minutes). It falls back to the JSON seeds in `src/content/seed` when Supabase isn't configured. `pnpm content:seed` regenerates `supabase/seed.sql` from those seeds. Migration: `20261213010000_marketing_content.sql`, with RLS so the public can only read active rows.
- **Placeholder visibility:** `showPlaceholders()` shows labelled sample content in development and with `SHOW_PLACEHOLDER_CONTENT=true`, and hides it in production. e2e builds with the flag on so all 20 sections are tested.
- **Forms without a database:** the newsletter and "notify me when this route opens" forms say sign-ups aren't open yet instead of faking success.
- **Coverage map:** built as an inline SVG from geoBoundaries data (`pnpm map:data`), with no map tiles or tokens. Everything on it comes from routes, offices and corridors, so it can't show coverage that doesn't exist.
- **`cn()` knows the custom theme tokens:** tailwind-merge was treating `text-display` and the other custom sizes as colours and dropping them, which shrank every SectionHeading. Fixed in `src/lib/utils.ts` with a regression test.

## Changes after Phase 1A (13 Dec 2026)

- Repositioned all copy as a global road, air and sea logistics company (client instruction, 13 Dec 2026). 5 Akim Road, Calabar is shown only as an office; the quote form no longer defaults to Calabar; the default map centre is now Nigeria's centre. Seeded routes are unchanged (they are data). Sea routes and rates are still needed from the client.
- Hero is full-bleed, full viewport height. Headlines are no longer line-clamped (longer slides were being cut off).
- Custom, on-brand controls: Select/SelectBox (with descriptions and icons), DatePicker (keyboard-accessible calendar grid, min/max, disabled days, presets), TimePicker (grouped slot chips), phone country picker, checkbox, radio cards, switch, inputs. Quick quote uses them; e2e drives them.
- Contact phone (+234 904 605 8884) and email (jmslogistics89@gmail.com) set from client input.

## Phase 1B checklist (13 Dec 2026)

- [x] All A8 marketing pages built: about, services (+7 service pages), ship, track, track/[id], business, business/developers (+ reference and openapi.json), network, network/offices/[slug], pricing, partners (+riders, couriers), support (+7 categories, 24 articles), faq (57 questions), contact, blog (+6 articles), careers (+roles), legal (6 pages).
- [x] Every page has at least 8 sections (legal and article pages are long-form), its own metadata, canonical, per-page OG image (`/og`) and JSON-LD (BreadcrumbList on every page; FAQPage, Article, Service, LocalBusiness where relevant).
- [x] No lorem ipsum. Unknown facts are `[PLACEHOLDER]` and listed in docs/placeholders.md (rows 18 to 35).
- [x] Sitemap built from `src/lib/marketing/sitemap/*` and covers every public page (69 URLs with preview content; drafts are excluded in production).
- [x] Prohibited items list and `screenDescription()` (shared by the legal page and, from Phase 3, booking screening).
- [x] Checks: typecheck, lint, Prettier clean; 358 unit tests; production build; e2e 62 passed, 6 skipped (WebKit, CI only). `e2e/pages.spec.ts` checks every sitemap page for status, one h1, section count, overflow, metadata, OG, JSON-LD and console or network errors.

## Decisions made in Phase 1B

- Every marketing page opens with a full-bleed photo hero (`PageHero`); the header floats over it on all marketing pages.
- Shared section kit in `src/components/marketing/page/`; long-form content is typed data (`ProseSection[]`) so it can move to the CMS unchanged.
- Blog pagination, search and filter are client-side over a static list; drafts are hidden in production, so /blog shows "coming soon" until JMS approves articles.
- Public tracking calls a SECURITY DEFINER RPC `get_public_tracking(p_tracking_id)` that Phase 3/4 must create; until then every ID shows the honest not-found state.
- /ship keeps the quote in the URL; Phase 2 login and signup must honour `?next=` (same-origin paths only) so the quote survives sign-in.
- Links to /login, /signup and /partners/apply/* were 404s until Phase 2; they are built and the pages.spec.ts allow-list is removed.
- Contact and business-lead forms write to `contact_messages` and `business_leads` (migration 20261213020000); they say "unavailable" honestly without a database. Rate limiting arrives with Phase 2.

## Phase 2 checklist (14 Dec 2026): auth, roles, onboarding

- [x] Database: profiles, user_roles, organizations and members, rider and partner applications, KYC documents (private `kyc` bucket), staff invites, append-only auth_events and audit_log, rate-limit buckets; RLS on every table (`supabase/migrations/20261214000000_auth_roles.sql`). 31 RLS tests run the real migrations in PGlite (`src/test/db`).
- [x] Roles and approvals live in the database and are mirrored into `app_metadata` by triggers; the app never trusts `user_metadata`.
- [x] One access policy (`src/lib/auth/access.ts`) used by middleware, portal layouts and post-login redirects; multi-role users get a portal switcher.
- [x] Login (email + password, phone OTP), personal and business signup, email confirmation, phone verification, forgot and reset password, `/auth/confirm`, `/auth/callback`, sign-out, onboarding.
- [x] Staff must use TOTP two-factor (aal2) before any `/admin` page; `/account/security` manages password, 2FA and sessions.
- [x] Rider application (10 steps) and courier/freight company application (8 steps), saved per step, KYC capture with the camera, payout account checked with Paystack, `/pending-approval` status page.
- [x] Business (KYB) verification at `/biz/verification`; until approved the merchant portal is limited to the dashboard, verification and account, with a banner.
- [x] Staff review: `/admin/partners` (riders, companies, businesses) with approve / request changes / suspend, all written to the audit log; `/admin/staff` invites.
- [x] Rate limits on login, OTP, signup, reset, MFA and bank checks; SMS OTP via Supabase Send-SMS hook (Termii first for +234, Twilio fallback).
- [x] Unit tests, e2e (`access`, `auth-ui`, `applications` specs), typecheck, lint, build.

## Decisions made in Phase 2

- Partner companies are created only through `start_partner_application()`, never by direct insert, so the caller always becomes its admin.
- Approving a rider or company grants the working role in the database; a suspended partner keeps the role but is blocked by the approval claim.
- Dev personas (`jms-dev-persona` cookie) stand in for real accounts in `next dev` and e2e; they never work on Vercel production.
- Without Supabase configured, forms say plainly that accounts are not live yet; application wizards run in "preview mode" and keep drafts on the device only.

### Supabase dashboard setup before go-live

1. Auth → Email: confirm email **on**; set Site URL and add `/auth/confirm` and `/auth/callback` redirect URLs.
2. Auth → Hooks: Send SMS hook → `https://<site>/api/hooks/send-sms`, secret in `SUPABASE_SMS_HOOK_SECRET` (format `v1,whsec_…`).
3. Auth → MFA: TOTP enroll and verify enabled.
4. Optional: Google provider, then set `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED=true`.
5. Set `TERMII_*`, `TWILIO_*` and `PAYSTACK_SECRET_KEY`; create the first `super_admin` with the service role (see README).

## Carried into later phases

- Links in the portal menus lead to 404s until their phases are built.
- Header, footer and home links to marketing pages (`/ship`, `/track`, `/services`, …) return 404 until Phase 1B. Next's prefetches of them are the console errors Lighthouse reports.
- Newsletter and route-interest actions can now use the shared rate limiter (`src/server/security/rate-limit.ts`).
- The push and notification-click handlers in `sw.ts` come in Phase 4. The rider offline outbox comes in Phase 6.
- Sentry and PostHog aren't wired up yet. Their environment variables are documented in `.env.example`.

## Phase 4 implementation (15 Dec 2026)

- Migration `20261215000000_tracking_notifications.sql` adds append-only events (including an automatic booked event), guarded scan RPC, a public city-level tracking projection, OTP verification with a five-attempt limit, private POD media, notification templates, in-app notifications, device subscriptions, an outbox, and rider location read access through shipment RLS.
- Shipment lists and private detail pages exist for customers, merchants and staff. The detail page shows the recorded timeline, ETA, journey map when coordinates exist, POD verification, signed photo/signature links, and links to share or report a problem. Assigned riders can enter a receiver OTP and capture optional photo/signature evidence to complete delivery.
- A scan attempts in-app, push, SMS and email delivery immediately according to stored preferences; the outbox is retried by `/api/notifications/drain` on a one-minute schedule. The service worker displays push alerts, opens the shipment link, and sets an app badge where supported.
- `/app/notifications` has unread filtering and mark-read actions. Staff can edit milestone templates at `/admin/notification-templates`, with an audit record.

**Local verification:** TypeScript, ESLint and production build pass. The migration and RLS pass 34 in-process Postgres tests; 2 Phase 4 portal tests pass on mobile and desktop Chrome. The broader unit suite passed 560 tests before the Phase 4 migration was adjusted; its one migration failure was fixed and the focused database suite passed after the fix.

**Acceptance still pending:** The Supabase migrations have not been applied to a live project. Staging needs provider credentials, a real booking/scan, timing checks for push/SMS/email, and push checks on Android Chrome, desktop Chrome and an installed iOS PWA.

## Phase 3 implementation (14 Dec 2026)

- Added geography, office, route, partner, versioned rate, quote, booking draft, payment, invoice, parcel, item, insurance, wallet, and double-entry ledger tables with RLS. Nigeria and Ghana network rows are seeded; all example prices remain unpublished until JMS approves real rates and transit times.
- Added the pure pricing engine and booking wizard with multiple parcels, prohibited item screening, service option pricing, autosaved drafts, and Paystack or Flutterwave checkout. Server verification checks provider transaction, amount, and currency. Payment finalization is atomic and idempotent, so duplicate callbacks cannot create duplicate shipments.
- Added generated 4 × 6 label, commercial invoice, and international customs declaration PDFs behind shipment access checks. Shipment detail links to the documents after a verified booking.
- Added route and rate editing with versioned publication and preview. Publishing requires staff action and audit entry.

**Remaining acceptance work:** Configure real approved rates, provider keys, and a staging Supabase project. Exercise test payments, webhook retries, label printing at 4 × 6, and customs paperwork with real data. Business wallet checkout, credit checkout, and insurance purchase are not wired to booking yet.

## Phase 5 implementation (14 Dec 2026)

- `/admin` has a responsive operations dashboard with scope-filtered shipment counts, seven-day bookings chart, status mix, exception and past-ETA counts, pending approvals, recent shipments, direct workflow links, and verified revenue by currency. Motion follows reduced-motion preferences.
- `/admin/shipments` supports search, status filtering, sorting, pagination, and CSV export. Shipment details check country or office scope before rendering. The hub lookup and exception queue use the same scope. Staff scans require a reason and the server action checks assigned scope before calling the tracking RPC.
- `/admin/audit` shows the newest 500 staff audit events to super admins. `/admin/support` triages contact messages into assignable tickets with priority, SLA, internal notes, and emailed replies when Resend is configured.
- `/admin/routes` edits routes and publishes versioned rate cards. `/admin/hub` records parcel measurements and content checks with private photos; manifests support scanning, dispatch, and destination-office receipt. `/admin/finance` lists verified payments and invoices with CSV export. `/admin/claims` opens and reviews damaged, delayed, or lost claims.
- `/admin/customers`, `/admin/cms`, and `/admin/settings` expose current inventory and configuration readiness.

**Verification:** TypeScript, targeted ESLint, and the production build passed after all admin pages were added. Desktop (1440 px) and mobile (390 px) Chrome screenshots of the dashboard were reviewed in local dev preview.

**Phase 5 completion (14 Dec 2026):** the items above that were still missing are now built.

- Hub re-weighing settles itself. `settle_measurement` opens one balance charge (heavier) or a refund request (lighter) against what has actually been paid, and replaces any earlier open adjustment. Customers see "Price adjustments" on their shipment page and pay the balance through Paystack/Flutterwave (`JMSADJ-` references, verified on return and by webhook, exact amount only).
- Refunds go through the provider (`src/server/payments/refunds.ts`, `src/server/finance/settle.ts`). A refund is claimed before it is sent, so it can never be sent twice. A second finance colleague approves it (super admin excepted). Paystack `refund.*` webhooks re-check with the API, and there is a "Check status" button.
- Finance is reached from the section nav on `/admin/finance`:
  - refunds and balance charges (approve, cancel, waive)
  - wallets and the double-entry ledger journal, with manual adjustments (super admin)
  - reconciliation against Paystack/Flutterwave CSV exports (`src/lib/finance/reconcile.ts`): amount and currency differences, paid-not-recorded, recorded-not-paid, missing on either side
  - credit limits for KYB-approved businesses
  - monthly reports with CSV export
- Payouts stay on the Phase 6 queue, and the Paystack `transfer.*` webhook now feeds it.
- Claims: an approved claim is paid from its detail page, either as a refund to the original payment or as credit to the customer's wallet (ledger: claims expense → wallet). Finance staff can request a refund from the admin shipment page.
- Editable CMS (`/admin/cms/[collection]`, driven by `src/lib/cms/collections.ts`) covers hero slides, testimonials, stats, partner logos, FAQs, careers, milestones, team and blog posts. Editors can upload images (public `cms-media` bucket), reorder items, switch them on or off, and preview the slideshow. "Import launch content" copies the built-in content in first. Pages are revalidated on every change, and every change is audited.
- Settings: prohibited items and insurance options editors (`/admin/settings/[collection]`, super admin). Checkout does not offer insurance yet.
- Placeholder sync:
  - `/admin/placeholders` lists every `[PLACEHOLDER…]` token on the public site (registry built by `pnpm placeholders:scan`) and lets staff type the real wording. `<Badge variant="placeholder">` then shows the confirmed value instead of the tag.
  - The guide also shows the remaining stand-ins in each content list, and routes whose rate card isn't published.
  - CMS items stop being placeholders automatically once they hold no placeholder text and no bundled stand-in photo.
  - Once real items exist in a list, its stand-ins are hidden.
  - "Parcels delivered" counts itself: JMS's figure plus every shipment delivered on the platform (`delivered_shipment_count()`).
  - Partner logos are grey and turn full colour on hover.
  - The six launch articles are published, without draft tags or inline placeholders.
- Migrations: `20261216020000_phase5_finance.sql`, `20261218000000_site_placeholders.sql`. DB tests: `src/test/db/phase5-finance.test.ts`.

**Verification:** typecheck and ESLint clean; Vitest 630/630 (including PGlite runs of every migration); new admin pages checked at 1440 and 390 px on a fresh dev server.

**Still required:** a live Supabase/staging run with real Paystack/Flutterwave test keys (refunds, transfers, webhooks), confirming the CSV export headers against real exports, and insurance at checkout once JMS confirms cover terms.

## Phase 6 implementation (14 Dec 2026)

- `/rider` now has a mobile job board with online status, live offers, alert sound and vibration, offer countdowns, and accept/decline controls. Job detail includes navigation links, pickup and delivery scanning, photo proof, delivery code or signature capture, failed delivery reasons, live location, and support chat or call requests.
- Rider arrival, pickup, delivery, and failed delivery actions use an IndexedDB outbox before syncing. Queued actions replay in order with stable IDs; the rider shell shows a pending sync count and manual retry. Location updates run while an active job page is open, with a 12 second throttle and screen wake lock where supported.
- `/rider/earnings`, `/rider/profile`, and `/rider/notifications` show earned commissions, payout requests, documents, ratings, and notification controls. The sender can rate a completed rider delivery.
- `/partner` has a contract offer board, manifest handover scanning, routes and service areas, team invitations, account details, and settlements. Partner admins can request payouts against earned balances.
- The migration adds approval checked job response RPCs, earned balance and reserved payout tables, idempotent offline tracking, private offer notification delivery, and access policies. Finance staff can initiate Paystack transfers from `/admin/finance/payouts`; provider status is verified before a payout is marked paid.

**Acceptance dependencies:** Apply migrations to a staging Supabase project and exercise real rider and partner accounts, phone push behavior, background and reconnect behavior on target devices, and a Paystack test transfer. Commissions must be set on jobs by JMS operations; the portal does not invent rates. Location tracking is foreground only while the active job page stays open.

### Phase 6 review (15 Dec 2026)

Gaps found against the Phase 6 checklist, now fixed:

- **No way to create rider or partner work.** Jobs could only be inserted by hand. Admin shipment pages now have a dispatch panel to offer, reassign or cancel pickup, delivery and line-haul jobs. It covers approved riders (local riders first) and approved partner companies, with the commission and offer window set by ops. Manifests can be offered to a partner as a contract. Every action is scope-checked and audited. Rpc `dispatch_delivery_job` refuses unapproved riders and partners and keeps one active job per shipment and kind.
- **Earnings were not on the double-entry ledger** (rule A5.7). Partner and rider earnings now post `earnings_expense → earnings`, and paid payouts post `earnings → payouts_clearing` (reversed if the payout is reversed). Existing rows were backfilled. Payout requests and the earnings screens read the ledger balance through `my_earnings_balances()`. `wallet_balances` now counts only spendable balance accounts.
- **Labels had a QR code but no Code 128 barcode.** Labels are now rendered by `src/server/documents/labels.tsx`, with Code 128 plus QR on a 4x6 page.
- **Links to missing pages.** `/app/account` and `/app/support` linked from the customer nav did not exist; both are built now.
- **Business shipment list showed personal shipments too.** It now filters by organization.
- **Developer marketing pages still said "Preview / request sandbox access".** They now link to the real console.

Migration: `20261219000000_phase6_dispatch_ledger.sql`. DB tests: `src/test/db/phase6-dispatch.test.ts`.

## Phase 7 implementation (15 Dec 2026)

- **`/biz` dashboard:**
  - KPIs (shipments, in transit, on-time rate, spend).
  - Six-month volume chart, wallet and credit balances, recent shipments.
- **`/biz/bulk`:**
  - CSV or Excel upload, with downloadable templates for both.
  - Automatic and manual column mapping.
  - Row validation with inline fixes; every row is priced against the live published rate card (serviceability and prohibited-item screening per row).
  - Pay once by card, wallet or credit.
  - Batch page with a single bulk label PDF.
  - Card batches are confirmed on return and by webhook (`JMSBAT-`).
- **Address book** (`/biz/addresses` shared by the team, `/app/addresses` personal): add, edit, delete, and import from CSV or Excel with a preview.
- **`/biz/wallet`:**
  - Ledger balance; Paystack or Flutterwave top-up (`JMSTOP-`, verified with the provider).
  - Credit line usage and limit.
  - Monthly credit invoices (`issue_credit_invoices`, run by the monthly cron), paid from the wallet or by card (`JMSCINV-`).
  - Ledger history.
- **`/biz/analytics`:** 3, 6 or 12 months of volume, spend and on-time rate, plus top routes; CSV export at `/api/biz/analytics`.
- **`/biz/team`:**
  - Emailed invitations (seven-day token, stored as a hash), accepted at `/team-invite/[token]`.
  - Per-member permissions (create shipments, view billing, manage team, manage API); removal.
  - The owner always has full access.
- **`/biz/developers`:**
  - Test and live API keys: shown once, stored as a sha256 hash; live keys only for approved businesses.
  - Webhook endpoints: https only, with an SSRF guard; signing secret shown once; rotate, pause, delete and send a test event.
  - Event log with retry, and request log.
- **Public API `/api/v1`:**
  - quotes; shipments (create, list, get, cancel); label PDF; tracking; webhooks.
  - Bearer key auth; 120 requests a minute per key (`X-RateLimit-*` headers).
  - `Idempotency-Key` on writes (replays, or 409 on a different body); one error shape `{error:{code,message,requestId}}`; request logging.
  - Test keys book into a sandbox (`JMS-XX-XX-9xxxxx` IDs, SPECIMEN labels) and never touch real shipments.
  - Live bookings are paid from the wallet or credit line in the same database transaction (402 when funds or credit run out).
  - The OpenAPI spec (`/api/v1/openapi.json`) is checked against the route handlers by `src/lib/developers/api-sync.test.ts`.
- **Webhooks:**
  - Queued by a trigger on every tracking event for live endpoints.
  - Signed `X-JMS-Signature: t=…,v1=HMAC-SHA256(secret, "t.body")`.
  - Delivered by the `/api/webhooks/drain` cron with backoff (8 attempts over about two days).
- **Cancellation:** API cancellation refunds wallet or credit payments to the account at once; card payments become a refund request for finance.
- **Migration and tests:** migration `20261220000000_phase7_merchant_api.sql`; DB tests `src/test/db/phase7-merchant.test.ts`.

**Verification:**

- Typecheck and ESLint are clean.
- Vitest passes 660 of 660 tests, including PGlite runs of every migration.
- All new routes return 200, 401 or 404 as expected on a fresh dev server.
- Customer account and support pages were checked at 1440 and 390 px.
- Business pages could only be viewed in their "no business account" state, because there is no local Supabase.

**Still required:**

- Apply both new migrations to staging.
- Exercise top-up, bulk card payment and credit invoice payment with Paystack and Flutterwave test keys.
- Deliver a webhook to a real https endpoint.
- Set `CRON_SECRET` on Vercel.
- Confirm the production API host (placeholder 30) and the credit terms (placeholder 41).
- Webhook DNS checks run before each delivery, but a DNS-rebinding attack between the check and the request is only partly mitigated. Route deliveries through an egress proxy before launch.

## Phase 8 implementation (15 Dec 2026)

- **Buy & Ship** (`/app/buy-and-ship`, `/admin/buy-and-ship`):
  - Customers send product links, descriptions, options, quantities and prices, plus a delivery address in Nigeria or Ghana. Prohibited-item screening runs on every line.
  - Staff quote item cost, shipping, duties estimate and a quote expiry. The service fee is calculated in the database from the fee rule (`public.buy_ship_fee`), so the customer and staff see the same figure.
  - Customers pay by card (`JMSBUY-` reference, verified with the provider, idempotent) or from the JMS wallet. Funds are held in a `buy_ship_held` ledger account.
  - Status flow: requested → quoted → paid → purchased → received at hub → shipped → delivered. Steps can't be skipped. "Purchased" needs the store order reference, and "shipped" needs a linked JMS shipment.
  - Quotes can't be changed once a card checkout has started, and wallet payment is refused while one is open.
  - A paid request that is cancelled is refunded to the customer's JMS wallet through the ledger.
  - Every step is an append-only event, written to the audit log and sent to the customer as a notification (in-app and email).
- **Fee rules and KYC threshold** (`/admin/settings/compliance`):
  - Seeded as `[PLACEHOLDER]`. Quotes are blocked until a super admin or finance officer confirms the fee rule.
  - The KYC threshold is set per currency by a super admin.
- **Claims** (`/app/claims`, `/biz/claims`):
  - Filed from a shipment (sender or business team member), with up to 10 photos or PDFs of evidence in the private `claim-evidence` bucket.
  - One open claim per shipment and kind. Evidence is shown to staff with signed URLs on `/admin/claims/[id]`, and decisions notify the claimant.
- **Support tickets** (`/app/support`, `/biz/support`):
  - Created with a category, optionally linked to a shipment or Buy & Ship request; threaded replies, and a customer reply reopens the ticket.
  - Staff replies to the customer notify them. WhatsApp deep links appear once the number is supplied; until then a placeholder badge shows.
- **Sender identity check (KYC)** (`/app/identity`, `/admin/customers/identity`):
  - Required for personal senders on international shipments whose declared value is above the threshold. Businesses are covered by business verification.
  - ID photo and selfie go to the private `kyc` bucket; only the last four characters of the ID number are stored. Staff can't review their own check.
  - The booking wizard blocks payment until the check is approved.
- **HS codes:** 184 HS 2022 six-digit codes seeded (`hs_codes`, generated by `scripts/build-hs-seed.mjs`). Suggestions appear on every item declaration in the booking wizard (`/api/hs-codes`).
- **Duties and taxes disclosure:**
  - International bookings show who pays duties (from the route's customs template) and must be accepted before payment.
  - Enforced in all three booking paths: the wizard, bulk upload, and the API (`acceptDutiesAndTaxes`, 422 `duties_not_accepted`).
- **Notifications:** `notifications.source_key` allows notices that aren't tied to a tracking event; it is unique per user, so retries never send twice.
- **Migrations:** `20261221000000_phase8_buyship_compliance.sql` and `20261221010000_hs_codes_seed.sql`. Apply both.
- **Tests:**
  - DB tests in `src/test/db/phase8-buyship.test.ts`; unit tests in `src/lib/customs/hs-codes.test.ts`.
  - Full suite: 677 of 677 pass; tsc and ESLint clean.
  - New screens load without errors in the no-database preview. They still need a check against a real Supabase project.
- **Other change:** the phone-only brand badge under the home hero was removed (client feedback).

## Phase 9 implementation (15 Dec 2026)

- **Security review:**
  - Security headers on every response (`src/lib/security/headers.ts`):
    - a Content-Security-Policy pinned to the services the app uses (the configured Supabase project, Mapbox, Sentry, PostHog), with no framing, plugins or off-site form posts;
    - HSTS (preload-ready), COOP and a tightened Permissions-Policy.
  - No nonce, so the marketing pages stay static (A6 performance). The trade-off is documented in the file.
  - Whole-schema RLS audit (`src/test/db/phase9-launch.test.ts`):
    - every public table has RLS;
    - no write policy is usable by anonymous visitors, on tables or storage;
    - SECURITY DEFINER functions callable by anon are an explicit reviewed list (fee arithmetic, a stats count, limited public tracking).
  - Secrets audit: `pnpm audit:secrets` scans every tracked file for key-like values (runs in CI). Every environment variable is registered in `src/lib/config/env-registry.ts`; a test fails if `.env.example` drifts or the code reads an unregistered variable, and no browser variable may hold a secret.
  - Rate limits and upload validation were reviewed in earlier phases (Phase 2 auth, Phase 7 API, Phase 8 uploads: type, size and path checks).
- **Observability:**
  - Sentry (`@sentry/nextjs`) on browser, server and edge. Off until `NEXT_PUBLIC_SENTRY_DSN` is set. No PII and no session replay. Source maps upload only when the Sentry build variables are set.
  - Every error boundary reports to Sentry, plus a new root `error.tsx` and `global-error.tsx`.
  - PostHog is strictly opt-in:
    - a consent banner appears only once a key is set, with a "Cookie settings" link in the footer;
    - no autocapture of form fields and no recordings;
    - tracking IDs are stripped from page URLs.
  - The cookie policy was updated to match (lawyer review still open, placeholder #48).
  - `/api/health` for uptime monitors (up or down only).
- **Launch readiness** (`/admin/launch`, super admin):
  - Provider keys per service (presence only, never values).
  - Live database checks:
    - migrations applied, a super admin exists;
    - every active route has a confirmed, published rate card;
    - Buy & Ship fee and KYC threshold confirmed;
    - prohibited items list reviewed, offices entered;
    - CMS placeholders cleared, no demo accounts in production.
  - All 12 PART C items, each linked to where it is filled in.
  - Missing launch keys are also logged once at server start in production.
- **Offices and hubs are editable** (`/admin/settings/offices`):
  - Migration `20261222000000_phase9_launch.sql` adds a slug, approximate-location and placeholder flags, and links staff invites to real offices.
  - Public network and contact pages, office pages, the sitemap, hub tools and staff scopes all read the same list, with the seed as fallback.
  - New offices get their public page on first visit.
- **Accessibility:**
  - axe (WCAG 2.0–2.2 A/AA) runs in `e2e/a11y.spec.ts` on every sitemap page, the auth pages and the main portal screens.
  - Fixed: the portal account menu's accessible name now starts with its visible text (WCAG 2.5.3); link blue on tinted callouts; contents numbering contrast.
- **Lighthouse CI** (`lighthouserc.json`):
  - Home, Services, Track, Ship and the customer dashboard on mobile.
  - Accessibility, Best Practices and SEO must score 100; CLS must stay under 0.05.
  - Performance 90+ and LCP are warnings until a CI baseline exists: local runs were noisy (see Phase 1A).
- **CI:** `.github/workflows/ci.yml` runs types, lint, unit and database tests and the secrets audit, then Playwright (mobile and desktop, including axe), then Lighthouse CI. No production secrets are needed.
- **End-to-end flows:** `e2e/staging/flows.spec.ts` (sign-up, sign-in, bulk upload, API booking, claim) runs against a seeded staging site. Card payment on the provider page and hub → rider → proof of delivery need a test card and staff two-factor codes, so they are scripted step by step in `docs/runbooks/staging-walkthrough.md`; their database rules are covered by the Phase 3, 5 and 6 database tests.
- **Demo data:** `pnpm demo:seed --staging` creates one account per role on `@demo.jmslogistics.test`, approved business, courier and rider, shipments, a claim, a ticket and a Buy & Ship request. It refuses production, and `/admin/launch` flags demo accounts if any reach production.
- **Docs:**
  - `docs/deployment.md`, `docs/environment.md`, `docs/roles.md`, `docs/launch-checklist.md`;
  - runbooks for payments, failed notifications and the staging walkthrough;
  - README links them all.
  - `.env` (git-ignored) lists every key, empty, ready to fill.
- **Results (15 Dec 2026):**
  - 695 unit and database tests pass; tsc, ESLint and the secrets audit are clean; the production build succeeds.
  - Playwright on mobile and desktop Chrome: 120 passed in the full run. The 10 failures were fixed and their specs re-run green (24 passed):
    - axe: account menu label in name, link and numbering contrast, keyboard access to the swipeable reviews;
    - a duplicate `h1` on the home page from the mobile hero intro;
    - an ambiguous selector in the shell test.
  - WebKit (iPhone) runs in CI only (macOS 12 here).
  - Not run: Lighthouse CI (needs GitHub Actions) and the staging flows (need a seeded staging project with keys).

## Phases 10–17 implementation: passenger transport (15 Dec 2026)

Built from `docs/TRANSPORT_REQUIREMENTS.md` (PART D). The client's decisions are in `docs/TRANSPORT_DECISIONS.md`; what is still open is in `docs/placeholders.md` rows 51–56.

| Area                          | What exists                                                                                                                                                                                                                                                                                                                                                            | Verified by                                                             |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Data and rules                | Migrations `20261223000000_transport_roles.sql` and `20261223010000_transport_core.sql`: services, compliance checklist, operators, vehicles, drivers, documents, terminals, routes, fare rules, trips, seats, holds, bookings, tickets, trip events (append-only), locations, luggage links, ratings, cases, earnings, settlements, notice outbox, RLS on every table | `src/test/db/transport.test.ts` (20 tests on real migrations in PGlite) |
| Activation gate (A9 rule 2)   | Postgres refuses to activate a service with an open required item, to schedule trips with an unapproved or expired operator/vehicle/driver, and to sell on a placeholder fare                                                                                                                                                                                          | DB tests                                                                |
| No double booking (A9 rule 3) | Seat holds with 10-minute expiry and row locks; idempotent confirmation; unique index per live seat                                                                                                                                                                                                                                                                    | DB tests                                                                |
| Money (A9 rule 4)             | Wallet → fares held → operator payable + commission on completion; cancellation fee and refund as separate journal lines; two-person settlement approval; departmental revenue from the ledger                                                                                                                                                                         | DB tests                                                                |
| Customer                      | `/app` Book a Ride / Send a Package; `/app/ride` search, seat map and checkout; `/app/trips` tickets with QR, live trip, cancel, rate, report, luggage collection, receipt; `/app/wallet`                                                                                                                                                                              | tsc, e2e `transport.spec.ts`                                            |
| Driver PWA                    | `/driver` trips, manifest, status controls, location sharing with wake lock, QR boarding scanner with offline cache and queue                                                                                                                                                                                                                                          | e2e (render and gates)                                                  |
| Operator portal               | `/operator` dashboard, trips and scheduling, fleet, drivers, fares, cases, settlements, company documents                                                                                                                                                                                                                                                              | e2e (render and gates)                                                  |
| Applications                  | `/partners/apply/driver` and `/partners/apply/operator` (form, then document checklist and uploads); linked from `/pending-approval`                                                                                                                                                                                                                                   | e2e                                                                     |
| JMS staff                     | `/admin/transport`: dashboard, services and compliance, approvals with document review, terminals/routes/fares, trips with staff refunds, cases with investigation workflow, driver performance, review moderation, finance (revenue, settlements)                                                                                                                     | e2e (render), all actions audited                                       |
| Jobs and notices              | `/api/cron/transport` every 5 minutes: hold release, departure and arrival notices, document expiry warnings (30/14/3 days), air status sync, outbox drain to in-app, push, SMS, email and WhatsApp                                                                                                                                                                    | unit tests                                                              |

Checks on 15 Dec 2026: `tsc` clean, ESLint clean, Vitest 733 passed, `next build` passed, Playwright desktop (access, app shell, applications, dev UI, transport) passed.

### Decisions

- Tickets are paid from the wallet only (top-up through the existing Paystack/Flutterwave flow), so seat sale and payment are one Postgres transaction.
- Departure times typed without a zone are read as Lagos time (UTC+1).
- Luggage collection reuses the logistics booking flow: a draft shipment is prefilled and linked to the ticket by ID when created (A9 rule 5).
- Written reviews are moderated before anyone else sees them; scores count immediately.
- Sea and air use the same engine; each stays unbookable until its own checklist is confirmed and signed off.

### Client decisions applied (15 Dec 2026)

The client's answers are in `docs/TRANSPORT_DECISIONS.md`, with a table mapping each one to its implementation. Summary:

| Decision                                                | Built as                                                                                                                                                                                                                                            |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Module name "JMS Logistics & Transport"                 | Transport screens, receipts and admin eyebrows; customer brand stays JMS Courier & Logistics                                                                                                                                                        |
| Hybrid model; air only through airlines/travel partners | Partner types (operator, airline, travel partner, JMS fleet) per operator; each service lists the partner types it accepts; air has no seat map or crew, needs a flight number and passenger ID; partners created by staff or by application        |
| Compliance per mode and jurisdiction, routes included   | Services per mode and country; required documents per subject, jurisdiction and partner type (route permits included); routes start closed and Postgres refuses to open them until the service is live and permits are verified                     |
| Nothing hardcoded                                       | Migration `20261223020000_transport_client_decisions.sql`: operator agreements (commission per operator and mode), cancellation policies, service charges, settlement cycles and integrations are all data, edited at `/admin/transport/commercial` |
| Refunds to wallet after approval                        | Refunds queue as `TRF-` records; automatic or finance-approved per policy; rejected refunds are retained with a reason; `/admin/transport/finance` queue                                                                                            |
| Luggage before payment; separate cargo                  | Allowance, excess charge and per-passenger ceiling shown at checkout; operators edit their own luggage charges; over-limit blocks payment and links to a cargo shipment                                                                             |
| Automated settlement with full breakdown                | Weekly/fortnightly/monthly cycles create statements automatically; per-booking breakdown (customer paid, service charges, refunds, fees, operator fare, commission, payable) for finance and operators                                              |
| Air configurable for many partners                      | Integration registry per operator (manual, aviationstack status; partner booking API stays inactive until an adapter and contract exist)                                                                                                            |
| Inactive until launch requirements are met              | A trip is sellable only when terms resolve: live service, open route, confirmed fare, active agreement, applicable policy, compliant operator/vehicle/crew                                                                                          |

Checks after the decisions (15 Dec 2026): `tsc` clean, ESLint clean, Vitest 749 passed (transport DB tests: 31), `next build` passed, Playwright desktop access, applications and transport specs passed (40).

### Still to do

- Client inputs, entered by admins: real regulatory requirements, launch partners and agreements, routes, fares, commission, policy values, service charges (rows 51–54 in `docs/placeholders.md`); ticket reference format, WhatsApp Business and lawyer review (rows 55–56).
- Staging run with real Supabase: apply → approve → schedule → book → board → complete → settle.
- Device checks: driver scanner and offline boarding on Android and iOS.
- Optional public `/travel` marketing page once the road service is live.

## Pre-launch audit (29 Dec 2026)

Security:

- Staff two-factor is now enforced in Postgres as well as the app: every staff policy needs an `aal2` session (`20261229000000_security_hardening.sql`). Before, a staff password alone could read staff-visible rows through the Data API.
- Two transport policies failed for everyone ("permission denied for function"): passengers can now read their refunds and operators their agreements.
- Refunds can never exceed the payment, and a claim is paid once (refund or wallet), enforced by triggers. A claim is paid by someone other than its approver, unless a super admin.
- Public tracking no longer shows notes typed at the door.
- Business members can only give or take permissions they hold; booking for a business needs `create_shipments`.
- Webhooks connect only to the address that was checked (DNS rebinding); push subscriptions accept browser vendors only; the password reset form works only within an hour of opening an emailed link; cron secrets are compared in constant time.
- Rate limits on contact, business lead, newsletter, route interest, invitations, driver applications and booking drafts.
- Dependencies: Next.js 15.5.31 plus overrides for `postcss`, `semver` and `glob`; `pnpm audit --prod` is clean.

Email: one branded design for every message (`src/lib/email`), sent through `src/server/email/send.ts` as HTML plus text, with idempotency keys on queued mail. The six Supabase Auth templates are generated from the same source. The templates are typed functions, not React Email (A4): its component package is deprecated and its renderer brought in packages with known vulnerabilities.

Interface: no native `<select>`, date input, `confirm()` or `prompt()` is left. Use `SelectField`, `DateField` and `DateTimeField` (`src/components/ui/form-fields.tsx`) and `confirmDialog` / `reasonDialog` (`src/components/ui/confirm-dialog.tsx`).

Fixed along the way: the support SLA date moved back an hour on each save, new rates defaulted to a time already past, and incident times were stored an hour late; date-and-time fields are now always Lagos time. A tracking message that keeps failing is dropped after about two days instead of being retried for ever.

Build: the three brand fonts now live in the repo (`src/fonts`, loaded by `src/app/fonts.ts`), so a build no longer fails when Google Fonts can't be reached. `/admin/launch` and `/api/health` now report missing tables; before, a count on a missing table looked like zero rows and passed.

## Portal dashboard redesign (29 Dec 2026)

Client-supplied reference, rebuilt in JMS blue and gold. All seven portals share it.

- Shell: tinted rail with a cut-out active tab, search (Ctrl/⌘ + K: any page in the portal, or a tracking ID), pill header buttons. Tokens `--canvas`, `--tile`, `--mark*`, `--ink-*` and utilities `ink-panel`, `rail-tab`, `no-scrollbar` in `globals.css`.
- Kit: `src/components/dashboard` (cards, stat rail, work list, journey strip, gauge, pill bars, trend line, shipment table). Use it for new portal home pages. One ink panel per group. Chart colours were checked for colour-blind separation in light and dark.
- Admin dashboard data: `src/server/admin/dashboard-extras.ts`, limited to the staff member's cities. Each block loads on its own; `null` means "could not be loaded" and shows as a dash, never as zero. Rider phone numbers show only to operational roles. Days are UTC.
- Customer home shows the person's own parcels, wallet and next trip (it used to say "No shipments yet" to everyone).
- Fixed: the header bell opened a 404 in the business, partner, driver, operator and admin portals. Link text in older portal screens was about 1.8:1 in dark mode.
- Not yet seen with real records: the hosted database has no shipments, riders or operators.

## Public site redesign (29 Dec 2026)

One idea on every public and sign-in page: **the horizon**, the curve in the JMS swoosh. Styles are in `src/app/marketing.css`, which the portals never load; parts are in `src/components/marketing/horizon`.

- Hero: photos rise over a curved horizon (`PhotoStage`). A gold vehicle travels from stop to stop and changes with the service; its CSS animation is the slideshow's clock. The hero also holds a tracking field.
- Live map: `src/lib/network/live-map.ts` builds one model from the active routes plus what staff added at **`/admin/live-map`**. The globe (`network-globe.tsx`, `globe-engine.ts`), the coverage map (`network/live-map.tsx`) and the figures under Road/Air/Sea all draw from it, so they always agree. A place is one of three things: **bookable** (on an active route, the only ones the quote form and booking accept, A5 rule 1), **served** (JMS delivers there and the team prices it: "Ask for a price"), or **coming soon**. Staff set the last two with "We deliver here now". Every Nigerian state without a city of its own gets its capital (`nigeria.ts`, switch "Every state in Nigeria"); the project owner stated nationwide coverage on 29 Dec 2026.
- **To confirm with the client:** the United Kingdom, United Arab Emirates, South Africa and United States show as served on request, to reach the six countries the owner asked for. Change them at `/admin/live-map`.
- The globe is a ball in every tab. A country does not zoom in, which would flatten it: `magnify` in `src/lib/marketing/globe.ts` spreads it around the ball. It is Canvas 2D, about 28 kB compressed with its outlines, loaded when it comes near the screen.
- Speed: home sections below the quote form are laid out only when they come near the screen (`content-visibility`, end of `marketing.css`), and become interactive only then (`WhenNear`). The server still sends all of their content. Never use `WhenNear` in a layout: a sleeping part that stays on the next page holds up every link.
- **Never put changing state in a provider around the whole site** (`app-providers.tsx`). A new context value makes React rebuild every section that is not interactive yet, in one block. Chrome's offer to install the app did this and froze the page for seconds on a slow phone, so `usePwa` now reads from a store.
- Install JMS banner: it is a `div` with the dialog role; `aside` may not have that role.
- Migration `20261230000000_live_map.sql` was applied to the hosted project on 30 Dec 2026. Until staff publish a first version, the table is empty and the site uses `DEFAULT_LIVE_MAP`. Publishing needs `SUPABASE_SERVICE_ROLE_KEY` on the server.
- Footer (30 Dec 2026): tracking field, contact details, every page grouped under plain titles, and the payment logos. An earlier route-map footer was rejected as hard to understand.
- Quote form: two cities and a size, priced as soon as both are known. Choosing a connection on the globe or the map fills it in (`home/pick-route.ts`).
- `Journey`: one parcel, its eight milestones driven by the scroll position. With reduced motion it is a plain list.
- `Section` is a full-width colour field (`light`, `white`, `dark`, `blue`, `gold`) with straight edges. The curved joins between sections were rejected; only the hero keeps its curve.
- A country on the globe is drawn with its own fine dots (`dotsInside`), like the International view. A raised blue plate was rejected.
- Header: one mark on `<html>` (`data-scrolled`, set before React starts) turns the bar white; style it with the `scrolled:` variant.
- Payment logos are the companies' own files, collected by `scripts/fetch-payment-logos.py`.
- **Shipping tickets, `/admin/labels`:** staff type a shipment or open a booking by its tracking ID, see the ticket and print it at 4 × 6 in, once or once for each piece. `lib/labels/ticket.ts` defines what a ticket says; `ShippingTicket` draws it on the home page and in the preview, `server/documents/labels.tsx` in every PDF label (customer, bulk batch, API). A typed ticket has no tracking ID, barcode or QR code, because only a booking gives an ID (A5 rule 3). Each print is audited, without names or addresses.
- Heroes: the headline and the sentence under it take two lines at most from 768 px up. `headlineLines` breaks the home headlines at a pause; keep new ones (Admin → Content) under about 44 characters.
- App section: the four features take turns with one white card that glides between them (`app-glider` in `marketing.css`; the timer is in `app-panel.tsx`). A gold progress line on top of each card was rejected. QR codes (`server/content/qr.ts`) are drawn with soft corners to match the rounded tiles they sit on.
- Scroll motion is CSS scroll-driven animation. Browsers without it, and people who ask for less motion, see the finished state.
- Different from A3 in `CLAUDE.md`: full-width fields instead of inset containers, and no capital-letter labels above headings or single coloured phrases in headings (`SectionHeading` has a plain `label` instead). A3 has not been edited; the client should confirm.
- A barcode-inspired version was tried first and rejected. Do not bring it back.
- Unfinished facts never show on the public site. The `[PLACEHOLDER: …]` tag stays in the content so `/admin/placeholders` keeps listing it; `src/lib/content/public-text.ts` decides whether visitors see a neutral sentence or nothing. Sample reviews, people, jobs, milestones and partner logos are never shown, not even in previews.
- Sample figures (1,007 parcels delivered) and sample rates appear only in local and preview builds (`showPlaceholders()`), without a label. Production leaves them out until staff enter real ones in Admin → Content → Stats and Admin → Routes & rates.
- Type checking: run `pnpm typecheck` from the project root. A tsconfig elsewhere that cannot resolve `@serwist/next/typings` stops before checking any code and looks clean.

### Speed and service pages (30 Dec 2026)

- **Judge speed on a finished build, never on `pnpm dev`.** The dev server builds each page when it is asked for: the same click took 2.4 s there and 0.04 s on a build.
- `pnpm site` checks the types, builds only when something changed, and serves the finished site on port 3200. The build is made in `.next-site-build` and replaces the served one (`.next-site`) only when it is complete, so a mistake in the code leaves the last good site open. It uses `tsconfig.site.json`: generated route types from two build folders contradict each other once a page is added. Keep finished builds off port 3000: their service worker stays in the browser and asks the dev server for pages nobody opened (`/~offline` cost 48 s). `PwaProvider` now removes such a leftover in dev.
- A press on a link shows a thin gold line at the top after 0.12 s if the page is not there yet (`navigation-progress.tsx`, `lib/navigation/progress.ts`). A page already in the browser opens before the line can show.
- The network (cities, routes, prices shown on pages, offices, live map) is read through `lib/supabase/public.ts`. In dev only, it keeps answers for five minutes, because each one takes about 0.6 s from Nigeria. Saving in the admin or a hard refresh clears them. Never put the time in such a query: it makes every request different, so nothing is reused. Page text and settings use `server/content/public-db.ts` instead, which keeps nothing: they are cached by tag, and an answer kept underneath would survive a save.
- In dev, `next.config.ts` leaves out the Sentry and Serwist wrappers.
- `Part` (`marketing/page/part.tsx`) wraps every section below a hero. On a click inside the site the hero is shown at once and the sections follow, one per frame. New public pages must use it: without it React builds the whole page before showing anything. Going back, and links to a place on a page, get the whole page at once.
- Photos show a tiny blurred preview until they arrive. Run `node scripts/photo-previews.mjs` after adding or replacing one in `public/images/hero`.
- A box that keeps its text in React state must read what is already in it when it starts (`coverage-board.tsx`): someone may type before the page is ready.
- Service pages have their own sections in `marketing/services`: `AudiencePanels` (who it's for), `FeatureBoard` (what you get), `StepPath` (how it works, from the user's reference), `PackGuide` (do and don't), `Restrictions` (the X-ray). The drawings are SVG from `iso.tsx` and `scenes.tsx` and need no script.
- A new audience or feature icon needs a drawing in `iso.tsx` (`OBJECTS`) or `feature-board.tsx` (`Picture`), otherwise it shows a stand-in.

## Website content, prices, jobs and Google from the dashboard (30 Dec 2026)

Staff change the public site in the dashboard. Migration `20261230210000_site_content.sql` was applied to the live database on 31 Dec 2026. On any other database, apply it before running this version of the site; until then every screen opens as a preview.

Dashboards open in light mode (31 Dec 2026). Dark, or matching the device, is each person's choice from the sun button in the header and is remembered on that device.

| Screen               | What it does                                                                                                                                        | Who can publish                     |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `/admin/cms`         | Every public page, section by section: headings, text, buttons, photos, Google title and description. Search finds a sentence anywhere on the site. | super admin, country admin          |
| `/admin/cms/lists`   | FAQs, articles, offices, testimonials, team, prohibited items and the other lists                                                                   | as before                           |
| `/admin/cms/contact` | Phone, email, WhatsApp, hours, social links: changed once, used on every page and in emails                                                         | super admin, country admin          |
| `/admin/cms/search`  | Codes for Google Search Console and Bing, setup steps, and pages whose Google title needs work                                                      | super admin, country admin          |
| `/admin/pricing`     | The price list on the site (routes and sample box) and each route's price                                                                           | operations manager too for the list |
| `/admin/careers`     | Jobs: place, pay, benefits, closing date, where to apply                                                                                            | as before                           |

- **How editing works.** The original wording stays in the code. `page_texts` stores only what staff changed, looked up by the original words per page. `withText(key, Page)` (`server/content/page-text.tsx`) swaps the words while the page is built, and does nothing when a page has no changes. Saving clears the cache of that page, so the change shows on the next visit.
- **New pages** must end with `export default withText("key", Page)` and use `pageSeo("key", …)`.
- **Wording inside interactive parts** (forms, search boxes, the menu): `const t = useWords()` and then `t("Words")` (`components/marketing/words.tsx`). Only changed words are sent to the browser.
- **A sentence with a live value**: `fill(t("What a {kg} kg box costs"), { kg })`. The editor refuses a change that drops a `{name}`.
- **Run `pnpm content:scan` after changing any wording in the code.** It rewrites the list the editor shows; a unit test fails while it is out of date. A changed sentence in the code loses the staff's edit of the old one.
- **Coverage**, measured on 28 built pages: 83% of all letters can be changed in the dashboard, about 90% without the API reference, which is made from the API itself. Route names, prices and dates come from the network and the rate cards.
- Prices on the site always come from each route's published rate card through the pricing engine. Staff choose which routes to list and never type a price into the page.
- A job disappears from the site by itself after its closing date, and is marked up for Google's job search.
- The site map lists live jobs and articles with the date they changed. Page titles say what people search for.
- `edit-tree.ts` must leave Radix's `Slottable` alone (buttons around links), or a page breaks as soon as it has one edit. There is a test.
- `Part` now also finds a place on another page when its section arrives late (`landOn` in `page/part.tsx`).
- **Typing or pressing before the page has started is kept** (`lib/forms/early-input.ts`, a small script in the root layout). Without it, pressing "See prices" or "Send message" on a slow phone reloaded the page and lost the text.
- `WhenNear` and `Part` hand React the same element on every render. When they did not, about one visit in seven built the quote section some 18 times over before showing it.

## Walk-in bookings at the counter (30 Dec 2026)

`/admin/labels` → "Book a walk-in". Staff book a customer who has no JMS account, take the money by hand and print the real ticket, with its tracking ID, barcode and QR code.

- Migration `20261230013603_counter_bookings.sql` was applied to the hosted project on 30 Dec 2026, and `database.types.ts` was regenerated from it. On a database without it, the tab says so and books nothing.
- **Not yet used for a real booking.** On 30 Dec 2026 the hosted project had no staff account and no approved price on any of its 118 open routes; both are needed first, for online bookings too (`/admin/launch` lists them).
- Same rules as an online booking: active route, published rate, goods screening, duties notice. The parts are `lib/booking/walk-in.ts` (form), `server/actions/admin-walk-in.ts` (rules) and `book_quote_at_counter` (the booking, payment, invoice and ledger lines in one transaction). One form makes one booking, however often it is pressed.
- Staff book only from cities they are assigned to (`getAdminScope`), and the booking is refused if the price has moved since they read it out.
- The shipment has no `sender_user_id`; it keeps `sender_phone` and `sender_email` instead, and the sender gets the same SMS and email updates as a receiver without an account. The staff member is stored on the payment (`collected_by`).
- Cash, bank transfer and POS each have their own ledger account (`counter_cash_*`, `counter_transfer_*`, `counter_pos_*`). Transfer and POS need a reference, and one reference pays for one booking. JMS does not check a transfer with the bank: staff confirm that it arrived.
- Refunds go through the usual finance queue with a second person; approving one records that the money was handed back. A re-weigh balance is collected under Finance → Refunds → Balance charges → "Record payment".
- Above the identity-check threshold, a shipment abroad cannot be booked at the counter: the customer verifies their ID in their own account first.
