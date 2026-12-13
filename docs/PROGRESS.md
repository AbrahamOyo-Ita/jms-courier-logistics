# Build progress

Phases from `docs/BUILD_PROMPT.md` (PART B), built in order. Each phase must pass its checklist before the next starts.

| Phase                                         | Status                                                                        |
| --------------------------------------------- | ----------------------------------------------------------------------------- |
| 0. Foundation, design system, PWA shell       | **Done** (13 Dec 2026), with the device checks noted below still to do        |
| 1A. Global layout and Home page               | **Done** (13 Dec 2026); Lighthouse mobile performance below target, see below |
| 1B. Other marketing pages                     | Next                                                                          |
| 2. Auth, roles, onboarding                    | Not started                                                                   |
| 3. Serviceability, pricing, booking, payments | Not started                                                                   |
| 4. Tracking, notifications, PWA features      | Not started                                                                   |
| 5. Admin and hub operations                   | Not started                                                                   |
| 6. Rider and partner portals                  | Not started                                                                   |
| 7. Merchant portal and public API             | Not started                                                                   |
| 8. Buy & Ship, claims, support, compliance    | Not started                                                                   |
| 9. Hardening and launch                       | Not started                                                                   |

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

## Carried into later phases

- `/login` does not exist yet (Phase 2). On a production build, anonymous visitors to a portal are redirected there and get a 404 for now.
- Links in the portal menus lead to 404s until their phases are built.
- Header, footer and home links to marketing pages (`/ship`, `/track`, `/services`, …) return 404 until Phase 1B. Next's prefetches of them are the console errors Lighthouse reports.
- Newsletter and route-interest actions need the shared rate limiter (Phase 2).
- The push and notification-click handlers in `sw.ts` come in Phase 4. The rider offline outbox comes in Phase 6.
- Sentry and PostHog aren't wired up yet. Their environment variables are documented in `.env.example`.
