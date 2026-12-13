# JMS Courier & Logistics

Web app and installable PWA for JMS Courier & Logistics (Calabar, Nigeria): marketing site, booking, tracking, and portals for customers, businesses, riders, partner companies and JMS staff.

- Project rules (always read first): [`CLAUDE.md`](CLAUDE.md)
- Full build plan, phases and open client inputs: [`docs/BUILD_PROMPT.md`](docs/BUILD_PROMPT.md)
- Phase status: [`docs/PROGRESS.md`](docs/PROGRESS.md)
- Unsupplied facts and assets: [`docs/placeholders.md`](docs/placeholders.md)

## Stack

Next.js 15 (App Router) · TypeScript strict · Tailwind CSS v4 · shadcn/ui (Radix) · motion · TanStack Query/Table · React Hook Form + Zod · Supabase · Serwist (service worker) · Mapbox GL · Vitest · Playwright.

## Getting started

```bash
pnpm install
cp .env.example .env.local      # fill in what you have; the app runs without Supabase in dev
pnpm dev                         # http://localhost:3000
```

Useful pages in development:

| URL                                            | What                                                                          |
| ---------------------------------------------- | ----------------------------------------------------------------------------- |
| `/dev/ui`                                      | Component library: every component and state, light and dark                  |
| `/app`, `/biz`, `/rider`, `/partner`, `/admin` | Portal app shells (dev preview shows all portals until auth lands in Phase 2) |
| `/~offline`                                    | Offline fallback page                                                         |
| `/manifest.webmanifest`                        | Web App Manifest                                                              |

## Scripts

| Command                                             | Does                                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------- |
| `pnpm dev`                                          | Dev server (Turbopack). The service worker is disabled in dev.                  |
| `pnpm build` / `pnpm start`                         | Production build (webpack, needed by Serwist) and server.                       |
| `pnpm check`                                        | Type check, lint and unit tests.                                                |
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
