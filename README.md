# JMS Courier & Logistics

Web app and installable PWA for JMS Courier & Logistics, a global logistics company moving goods by road, air and sea (local, nationwide across Nigeria and international): marketing site, booking, tracking, and portals for customers, businesses, riders, partner companies and JMS staff.

- Project rules (always read first): [`CLAUDE.md`](CLAUDE.md)
- Full build plan, phases and open client inputs: [`docs/BUILD_PROMPT.md`](docs/BUILD_PROMPT.md)
- Phase status: [`docs/PROGRESS.md`](docs/PROGRESS.md)
- Unsupplied facts and assets: [`docs/placeholders.md`](docs/placeholders.md)

## Documentation

| Doc                                                                            | For                                                                          |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| [`docs/deployment.md`](docs/deployment.md)                                     | Supabase, Vercel, domain, providers, monitoring, first super admin, releases |
| [`docs/environment.md`](docs/environment.md)                                   | Every environment variable and where to get it (template: `.env.example`)    |
| [`docs/launch-checklist.md`](docs/launch-checklist.md)                         | PART C client inputs and the go-live gate (live view: `/admin/launch`)       |
| [`docs/roles.md`](docs/roles.md)                                               | What each role can do and where                                              |
| [`docs/runbooks/payments.md`](docs/runbooks/payments.md)                       | Missing payments, reconciliation, refunds, payouts, provider outages         |
| [`docs/runbooks/notifications.md`](docs/runbooks/notifications.md)             | Stuck or failed SMS, email and push; forcing retries                         |
| [`docs/runbooks/staging-walkthrough.md`](docs/runbooks/staging-walkthrough.md) | The pre-launch walkthrough on staging with demo data                         |

## Stack

Next.js 15 (App Router) · TypeScript strict · Tailwind CSS v4 · shadcn/ui (Radix) · motion · TanStack Query/Table · React Hook Form + Zod · Supabase · Serwist (service worker) · Mapbox GL · Vitest · Playwright.

## Getting started

```bash
pnpm install
# .env lists every key, empty; fill in what you have (the app runs without Supabase in dev)
pnpm dev                         # http://localhost:3000, for changing code
pnpm site                        # http://localhost:3200, the finished site at full speed
```

**To look at the site or show it to someone, use `pnpm site`.** It builds once (a few minutes, and only after a change), and then pages open in milliseconds, as they do for visitors. `pnpm dev` builds each page at the moment someone opens it, so the first click on every page is slow there.

Useful pages in development:

| URL                                            | What                                                                        |
| ---------------------------------------------- | --------------------------------------------------------------------------- |
| `/dev/ui`                                      | Component library: every component and state, light and dark                |
| `/app`, `/biz`, `/rider`, `/partner`, `/admin` | Portals. Without Supabase, the dev-preview persona switcher shows each role |
| `/~offline`                                    | Offline fallback page                                                       |
| `/manifest.webmanifest`                        | Web App Manifest                                                            |

## Scripts

| Command                                             | Does                                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------- |
| `pnpm dev`                                          | Dev server (Turbopack). The service worker is disabled in dev.                  |
| `pnpm site`                                         | Finished build on port 3200, built again only when something changed.           |
| `pnpm build` / `pnpm start`                         | Production build (webpack, needed by Serwist) and server.                       |
| `pnpm check`                                        | Type check, lint, unit and database tests, secrets audit.                       |
| `pnpm audit:secrets`                                | Fails if anything key-like is committed.                                        |
| `pnpm demo:seed --staging`                          | Demo accounts and data for a staging walkthrough (refuses production).          |
| `pnpm lhci`                                         | Lighthouse CI against a production build (`pnpm build` first).                  |
| `pnpm test`                                         | Unit tests (Vitest).                                                            |
| `pnpm e2e:install` then `pnpm e2e`                  | Playwright on Pixel 7, iPhone 14 and desktop Chrome against a production build. |
| `pnpm pwa:assets`                                   | Regenerate icons and iOS splash screens from `public/brand/jms-mark.svg`.       |
| `pnpm db:start` / `pnpm db:reset` / `pnpm db:types` | Local Supabase (needs Docker), apply migrations, regenerate DB types.           |

## Testing the PWA

The service worker only exists in production builds:

```bash
pnpm build && pnpm start
```

- **Android Chrome / desktop Chrome:** open the site, wait for the install banner (about 20 seconds) or use the browser menu → Install.
- **iPhone (Safari):** Share → Add to Home Screen. The app opens standalone with a splash screen. Push notifications on iOS only work once installed (iOS 16.4+).
- **Offline:** open DevTools → Network → Offline, then navigate to a page you haven't visited: the branded offline page appears.
- Testing on a phone needs HTTPS (camera, service worker): use a tunnel such as `cloudflared tunnel --url http://localhost:3000` or deploy a Vercel preview.

## Accounts and roles (Phase 2)

- Roles are stored in `public.user_roles` and copied into each user's `app_metadata` by database triggers. Never edit `app_metadata` by hand.
- Create the first super admin once, after that person has signed up, using the Supabase SQL editor (service role):

  ```sql
  insert into public.user_roles (user_id, role)
  select id, 'super_admin' from auth.users where email = '<their email>';
  ```

  They must then set up two-factor at `/account/security/two-factor` before `/admin` opens. All other staff are invited from `/admin/staff`.

- In `next dev`, the "Dev preview" persona switcher in the portal shell lets you view each role without accounts (never on Vercel production).

## Phase 4 tracking and notifications

Apply the migrations through `20261215000000_tracking_notifications.sql` before using the tracking screens. Configure Supabase, `SUPABASE_SERVICE_ROLE_KEY`, Termii or Twilio, Resend, VAPID keys, `NEXT_PUBLIC_SITE_URL`, and `CRON_SECRET` from `.env.example`. Vercel calls the authenticated notification retry route once per minute; a scan also attempts delivery immediately.

New shipments get a `booked` tracking event automatically. JMS staff record scans from `/admin/shipments/[id]`. Assigned riders complete an out-for-delivery job from `/rider/deliver/[id]` using the receiver's six-digit code, with optional photo and signature. Senders and merchants see private detail from their shipment lists; `/track/[trackingId]` remains the limited public view. Users turn on device push from `/app/notifications` after reading the in-app explanation.

Staging acceptance still requires a real shipment, configured providers and device checks on Android Chrome, desktop Chrome and an installed iOS PWA. See `docs/PROGRESS.md` for the exact pending checks.

## Folder structure

```
src/app/(marketing)/    public site
src/app/(auth)/         login, signup, onboarding (Phase 2)
src/app/(portal)/       app | biz | rider | partner | admin
src/app/dev/ui/         component showcase (dev only)
src/components/ui/      themed primitives and JMS components
src/components/portal/  app shell, portal states
src/components/pwa/     install prompt, offline banner, SW provider
src/lib/                supabase, auth, tracking, maps, media, pwa, config…
src/server/             server-only code (session, actions, services, repositories)
supabase/migrations/    SQL migrations
scripts/                asset generation
e2e/                    Playwright tests
```
