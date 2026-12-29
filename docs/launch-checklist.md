# Launch checklist

The live view of this list is `/admin/launch` (super admin). It checks keys and database facts automatically. This file records the items only people can tick: sign-offs, reviews and decisions.

## PART C: inputs only JMS can supply

The platform is built to take each of these without code changes, except where noted. Until supplied, each is marked `[PLACEHOLDER]` and hidden or labelled in production (rule A5.12). Details are in [placeholders.md](placeholders.md).

| #   | Input                                                       | Where it goes                                                                                                                  | Checked automatically       | Done |
| --- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------- | ---- |
| C1  | Brand colour sign-off (flyer royal blue and gold is in use) | Sign-off only. A change would be made in `src/app/globals.css`                                                                 | No                          | ☐    |
| C2  | Logo in SVG, colour and white                               | Replace `public/brand/jms-logo.svg` and `jms-logo-white.svg`, then run `pnpm brand:assets` and `pnpm pwa:assets` (code change) | No                          | ☐    |
| C3  | WhatsApp number, support hours                              | `NEXT_PUBLIC_CONTACT_WHATSAPP` in Vercel; hours in `/admin/settings/offices`                                                   | WhatsApp: yes               | ☐    |
| C4  | Launch corridors and cities                                 | `/admin/routes`: activate routes. New cities or countries need a migration (code change)                                       | Active routes: yes          | ☐    |
| C5  | Real rate cards per route and tier                          | `/admin/routes/[id]`: new rate card version, then publish                                                                      | Yes                         | ☐    |
| C6  | Hub model and office addresses                              | `/admin/settings/offices`                                                                                                      | Yes                         | ☐    |
| C7  | Buy & Ship fee structure                                    | `/admin/settings/compliance`. Quotes are blocked until confirmed                                                               | Yes                         | ☐    |
| C8  | Licensed photography (10 hero, 20–30 inner pages)           | `/admin/cms/hero-slides` (upload). Inner-page photos live in `public/images` (code change)                                     | Hero: yes                   | ☐    |
| C9  | Real stats, partner logos, testimonials (with permission)   | `/admin/cms/stats`, `/admin/cms/partner-logos`, `/admin/cms/testimonials`, `/admin/placeholders`                               | Yes                         | ☐    |
| C10 | Payment, SMS and email provider accounts and keys           | Vercel environment variables ([environment.md](environment.md))                                                                | Yes                         | ☐    |
| C11 | Legal pages reviewed by a lawyer                            | `src/content/legal/*` (code change), including the open `[PLACEHOLDER]` lines                                                  | No                          | ☐    |
| C12 | Domain and DNS for jmslogistics.com                         | Vercel domains + DNS ([deployment.md](deployment.md#3-domain-and-dns-part-c-item-12))                                          | `NEXT_PUBLIC_SITE_URL`: yes | ☐    |

Also still open from earlier phases (see [placeholders.md](placeholders.md)):

- KYC threshold and accepted ID types (#44);
- who pays duties on each route (#45);
- prohibited items list review (`/admin/settings/prohibited-items`);
- insurance terms;
- credit terms (#41);
- payout rails outside Nigeria (#39).

## Technical go-live

| Check                                                                                               | How                                                                | Done |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ---- |
| All migrations applied to production                                                                | `/admin/launch` → "Latest migrations applied"                      | ☐    |
| Supabase auth: site URL, redirect URLs, email templates, SMTP, SMS hook, TOTP                       | [deployment.md](deployment.md) §1                                  | ☐    |
| Vercel: every launch variable set, region `lhr1`, Pro plan for per-minute crons                     | [deployment.md](deployment.md) §2, `/admin/launch`                 | ☐    |
| Paystack and Flutterwave webhooks point at production, live keys in place                           | [deployment.md](deployment.md) §4                                  | ☐    |
| Resend domain verified (SPF, DKIM, DMARC); Termii sender ID approved                                | Provider dashboards                                                | ☐    |
| First super admin created, two-factor on; staff invited                                             | [deployment.md](deployment.md) §6                                  | ☐    |
| Staging walkthrough passed with test keys                                                           | [runbooks/staging-walkthrough.md](runbooks/staging-walkthrough.md) | ☐    |
| CI green on `main`: types, lint, tests, secrets audit, e2e + axe, Lighthouse                        | GitHub Actions                                                     | ☐    |
| PWA checked on a real Android phone, desktop Chrome and an installed iPhone (push, camera, offline) | README → "Testing the PWA"                                         | ☐    |
| Sentry receiving errors; uptime monitor on `/api/health`                                            | Trigger a test error on staging                                    | ☐    |
| No demo accounts in production                                                                      | `/admin/launch`                                                    | ☐    |
| One real low-value shipment end to end on production, then refunded                                 | Same steps as the walkthrough §1–2, live card                      | ☐    |
