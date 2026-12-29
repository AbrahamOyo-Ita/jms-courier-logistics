# Environment variables

Every variable the app reads is registered in `src/lib/config/env-registry.ts`. A test fails if `.env.example` and the registry drift apart, or if the code reads an unregistered variable. `/admin/launch` shows which ones are set in the running deployment, never their values.

- **Local:** fill in `.env` (git-ignored) or `.env.local`.
- **Production and staging:** Vercel → Project → Settings → Environment Variables. Use the **Production** scope for live keys and **Preview** for staging/test keys. Redeploy after changes.
- Anything starting `NEXT_PUBLIC_` is sent to browsers. Only the public values below may go there.

## Needed for launch

| Variable                                                    | Where to get it                                                                                                                          |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                                      | `https://www.jmslogistics.com` (no trailing slash)                                                                                       |
| `CRON_SECRET`                                               | Generate: `openssl rand -hex 32`. Vercel Cron sends it to `/api/notifications/drain`, `/api/webhooks/drain`, `/api/cron/credit-invoices` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API                                                                                                        |
| `SUPABASE_SERVICE_ROLE_KEY`                                 | Same page, the service_role / secret key. **Server only**: it bypasses Row Level Security                                                |
| `SUPABASE_SMS_HOOK_SECRET`                                  | Supabase → Authentication → Hooks → Send SMS (see [deployment.md](deployment.md) step 1.6)                                               |
| `NEXT_PUBLIC_MAPBOX_TOKEN`                                  | Mapbox → Tokens → create a public token, URL-restricted to your domains                                                                  |
| `PAYSTACK_SECRET_KEY`                                       | Paystack → Settings → API Keys & Webhooks (`sk_live_…`; `sk_test_…` on staging)                                                          |
| `FLUTTERWAVE_SECRET_KEY`                                    | Flutterwave → Settings → API keys (`FLWSECK-…`)                                                                                          |
| `FLUTTERWAVE_WEBHOOK_HASH`                                  | Any long random string; enter the same in Flutterwave → Settings → Webhooks → Secret hash                                                |
| `TERMII_API_KEY`, `TERMII_SENDER_ID`                        | Termii dashboard → API. The sender ID (e.g. `JMS`) must be approved by Termii, which can take a few days                                 |
| `RESEND_API_KEY`, `EMAIL_FROM`                              | Resend → API Keys; verify `jmslogistics.com` first. `EMAIL_FROM` e.g. `JMS Courier & Logistics <notifications@jmslogistics.com>`         |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`         | Run once: `npx web-push generate-vapid-keys`. **Never change them after launch**: every push subscription would break                    |
| `VAPID_SUBJECT`                                             | `mailto:support@jmslogistics.com`                                                                                                        |

## Recommended

| Variable                                                        | Why                                                                                          |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_CONTACT_WHATSAPP`                                  | WhatsApp buttons on support and tickets stay hidden until set (E.164, e.g. `+2348012345678`) |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` | SMS fallback when Termii fails, and better delivery to Ghana                                 |
| `NEXT_PUBLIC_SENTRY_DSN`                                        | Error monitoring for the browser and server; off until set                                   |

## Optional

| Variable                                                 | Effect                                                                                                 |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `PAYSTACK_WEBHOOK_SECRET`                                | Only if Paystack issues a separate timestamped-signature secret; classic signatures use the secret key |
| `TERMII_BASE_URL`                                        | Your account's API base URL if Termii gives you one; default `https://api.ng.termii.com`               |
| `NEXT_PUBLIC_CONTACT_PHONE`, `NEXT_PUBLIC_CONTACT_EMAIL` | Override the supplied phone and email                                                                  |
| `NEXT_PUBLIC_MAPBOX_STYLE`                               | A custom Mapbox style URL                                                                              |
| `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED`                        | `true` shows Google sign-in (enable the provider in Supabase first)                                    |
| `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`    | Opt-in product analytics; visitors are asked first. Host defaults to the EU cloud                      |
| `NEXT_PUBLIC_SOCIAL_*`, `NEXT_PUBLIC_STATUS_PAGE_URL`    | Footer social icons and the help-centre status link appear when set (https only)                       |

Staging and local only, never in Production: `ENABLE_DEV_UI`, `PORTAL_DEV_PREVIEW`, `SHOW_PLACEHOLDER_CONTENT`, `NEXT_PUBLIC_ENABLE_SW_IN_DEV`.

## Build and CLI only

| Variable                                            | Used by                                        |
| --------------------------------------------------- | ---------------------------------------------- |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | Source map upload during `next build` (Vercel) |
| `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD`      | `supabase link` / `supabase db push`           |
| `DEMO_PASSWORD`                                     | `pnpm demo:seed --staging` (staging only)      |
| `E2E_STAGING`, `E2E_API_KEY`, `PLAYWRIGHT_BASE_URL` | Staging end-to-end flows (`e2e/staging`)       |

## Rotating a secret

1. Create the new key at the provider.
2. Update it in Vercel (Production) and redeploy.
3. Revoke the old key at the provider.
4. Check `/admin/launch` and `/api/health`.

`FLUTTERWAVE_WEBHOOK_HASH` must change in Flutterwave and Vercel at the same time, or webhooks are rejected in between. That is harmless: the payment is still confirmed when the customer returns, and the reconciliation report catches the rest.

Run `pnpm audit:secrets` before every release. It fails if a key-like value is committed anywhere in the repository.
