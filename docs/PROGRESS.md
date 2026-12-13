# Build progress

Phases from `docs/BUILD_PROMPT.md` (PART B), built in order. Each phase must pass its checklist before the next starts.

| Phase | Status |
|---|---|
| 0. Foundation, design system, PWA shell | **Done** (13 Dec 2026), with the device checks noted below still to do |
| 1A. Global layout and Home page | Next |
| 1B. Other marketing pages | Not started |
| 2. Auth, roles, onboarding | Not started |
| 3. Serviceability, pricing, booking, payments | Not started |
| 4. Tracking, notifications, PWA features | Not started |
| 5. Admin and hub operations | Not started |
| 6. Rider and partner portals | Not started |
| 7. Merchant portal and public API | Not started |
| 8. Buy & Ship, claims, support, compliance | Not started |
| 9. Hardening and launch | Not started |

## Phase 0 checklist

| Item | Result | How it was verified |
|---|---|---|
| `/dev/ui` shows every component in all states | Pass | 14 sections (buttons, cards, status pills, forms incl. phone/OTP/combobox, stepper, tabs, accordion, dialog, sheet, toasts, data table with data/loading/empty/error, empty/skeleton states, timeline, map, file drop, camera, scanner, PWA). e2e `dev-ui.spec.ts`, plus screenshots in light and dark. |
| PWA installable | Pass (Chrome) | Lighthouse 12+ no longer has a PWA category, so e2e asks Chrome directly (`Page.getInstallabilityErrors`): no errors apart from `in-incognito`, which comes from the test browser profile. Manifest, icons, iOS meta tags and 12 splash images are also checked. |
| Installs on Android Chrome and iOS Safari, opens standalone with splash | **Not yet verified on a real device** | Needs an HTTPS URL (Vercel preview or a tunnel) and a physical Android phone and iPhone. Steps are in `README.md` → "Testing the PWA". |
| Offline page shows when the network is off | Pass | e2e: page controlled by the service worker, then offline, then navigate to an unvisited URL: the branded `/~offline` page appears. |
| Reduced motion disables non-essential animation | Pass | e2e: with `prefers-reduced-motion: reduce` transitions compute to ~0s; without it they run. `MotionConfig reducedMotion="user"` covers `motion` animations. |

Other Phase 0 results: 77 unit tests (including WCAG AA contrast for every brand colour pair and status pill) and 28 e2e tests on Pixel 7 and desktop Chrome pass. The iPhone (WebKit) e2e project runs in CI only, because Playwright's bundled browsers don't support macOS 12, the development Mac's OS; locally, set `E2E_SYSTEM_CHROME=1` to use the installed Chrome.

## Decisions made in Phase 0

- **Build uses webpack:** `next build` doesn't use `--turbopack`, because Serwist builds the service worker with webpack. Dev still uses Turbopack, with the service worker turned off.
- **Service worker updates wait for the user:** the "Reload" button on the update toast applies an update. The page never reloads by itself, including when a service worker installs for the first time.
- **Dark mode is for portals only:** the `.dark` class goes on `<html>` only inside portal layouts, and is removed when the user leaves a portal. The marketing site is always light.
- **Portal dev preview:** without Supabase or a signed-in user, `next dev` shows every portal under a visible "Dev preview" banner. On a production build this needs `PORTAL_DEV_PREVIEW=true`, and it never works on Vercel production. Auth guards replace it in Phase 2.
- **`radix-ui` is in `optimizePackageImports`:** without it, a single `<Slot>` loaded every Radix primitive. Fixing it cut home page JS from 200 kB to 115 kB.
- **Roles are read from `app_metadata.roles` only:** that field can only be written with the service role. `user_metadata` can be edited by users, so it is never trusted.

## Carried into later phases

- `/login` does not exist yet (Phase 2). On a production build, anonymous visitors to a portal are redirected there and get a 404 for now.
- Links in the portal menus lead to 404s until their phases are built.
- The push and notification-click handlers in `sw.ts` come in Phase 4. The rider offline outbox comes in Phase 6.
- Sentry and PostHog aren't wired up yet. Their environment variables are documented in `.env.example`.
