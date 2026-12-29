# Deployment

How to take JMS from this repository to production at www.jmslogistics.com. Do it once on a **staging** project first, run the walkthrough in [runbooks/staging-walkthrough.md](runbooks/staging-walkthrough.md), then repeat for production.

You need: a Supabase account, a Vercel account, access to the jmslogistics.com DNS, and the provider accounts listed in [environment.md](environment.md).

## 1. Supabase project

1. Create a project. The database and the Vercel functions must sit in the same city: every signed-in page makes several database calls. The hosted project is in Ireland (`eu-west-1`), which pairs with Vercel `dub1` (set in `vercel.json`). If you create a project elsewhere, change `regions` to match, e.g. London `eu-west-2` with `lhr1`.
2. Install the CLI (`brew install supabase/tap/supabase`), then from the repository:

   ```bash
   supabase login
   supabase link --project-ref <project-ref>     # asks for the database password
   supabase db push --include-seed               # all migrations + seed.sql + seed-prohibited.sql
   ```

   `--include-seed` loads the marketing content and the draft prohibited-items list so staff can edit them in the admin. The seeds use `on conflict … do update`, so running them again is safe, but it **overwrites** content edits. Only use `--include-seed` on the first push.

3. **Authentication → URL configuration**
   - Site URL: `https://www.jmslogistics.com`
   - Redirect URLs: `https://www.jmslogistics.com/auth/confirm`, `https://www.jmslogistics.com/auth/callback`. Add the staging and Vercel preview domains on the staging project.
4. **Authentication → Email templates.** Do step 5 (SMTP) first: on Supabase's free plan, custom templates are refused until custom SMTP is connected. With Supabase's default templates, password reset and staff invitations don't work. The app confirms links server-side, so each template must link to `/auth/confirm` with a token hash. Branded, ready-to-paste HTML for every template is in `supabase/templates/` (subjects in `AUTH_EMAILS`, `src/lib/email/templates.ts`). Don't edit the HTML by hand: change the source and run `pnpm emails:build`. The links inside are:

   | Template       | Link                                                                                                |
   | -------------- | --------------------------------------------------------------------------------------------------- |
   | Confirm signup | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup`                               |
   | Invite user    | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/reset-password?invite=1` |
   | Magic link     | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=magiclink`                            |
   | Reset password | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`                             |
   | Change email   | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email_change`                         |

   Reauthentication uses a code (`{{ .Token }}`) instead of a link. Under **Authentication → Providers → Email**, set the minimum password length to 10 (the app's own rule).

5. **Authentication → SMTP.** Use Resend's SMTP (smtp.resend.com, user `resend`, password = your Resend API key) and a `jmslogistics.com` sender, so auth emails don't come from Supabase's rate-limited default sender.
6. **Authentication → Providers → Phone**: enable phone sign-in. Then **Authentication → Hooks → Send SMS**: HTTPS hook to `https://www.jmslogistics.com/api/hooks/send-sms`. Copy the generated secret into `SUPABASE_SMS_HOOK_SECRET`. JMS then sends OTPs through Termii, falling back to Twilio.
7. **Authentication → Multi-factor**: enable TOTP (staff must use it before `/admin` opens).
8. Optional: **Authentication → Providers → Google**. Then set `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED=true`.
9. Storage buckets (`kyc`, `shipment-media`, `claim-evidence`, `cms-media`) are created by the migrations. Check all four exist under **Storage**.
10. **Database → Backups**: confirm daily backups. Point-in-time recovery (Pro plan add-on) is recommended once real money moves.

## 2. Vercel project

1. Import the GitHub repository. Framework: Next.js. Build command: `pnpm build`. Node 22.
2. **Settings → Functions → Region**: `dub1` (Dublin), next to the database in `eu-west-1`. `vercel.json` sets this; check the dashboard agrees.
3. **Settings → Environment Variables**: add every `[LAUNCH]` variable from `.env` / [environment.md](environment.md) for **Production**. Add the staging values to **Preview**. Never set `PORTAL_DEV_PREVIEW`, `ENABLE_DEV_UI` or `SHOW_PLACEHOLDER_CONTENT` in Production.
4. **Cron jobs** come from `vercel.json`:
   - notifications retry and webhook delivery every minute;
   - credit invoices on the 1st of each month;
   - transport (expired seat holds, reminders) every five minutes.

   Per-minute crons need the **Pro** plan; Hobby runs crons once a day. Vercel sends `CRON_SECRET` automatically.

5. Deploy. Then open `https://<deployment>/api/health`. It should report `{"status":"ok","database":"up"}`.

## 3. Domain and DNS (PART C item 12)

1. In Vercel → Domains, add `www.jmslogistics.com` (primary) and `jmslogistics.com` (redirects to www).
2. At the DNS host, create the records Vercel shows (an `A` record for the apex, a `CNAME` for www).
3. In Resend → Domains, add `jmslogistics.com`, then create the SPF, DKIM and DMARC records it lists. Do the same for Supabase SMTP if you use a different sender.
4. Set `NEXT_PUBLIC_SITE_URL=https://www.jmslogistics.com` and redeploy.
5. After a week on HTTPS without problems, submit the domain to hstspreload.org (the app already sends a preload-ready HSTS header).

## 4. Payment providers

**Paystack** (Settings → API Keys & Webhooks):

- Webhook URL: `https://www.jmslogistics.com/api/payments/paystack`
- Callback URLs are set per transaction by the app; leave the dashboard field empty.

**Flutterwave** (Settings → Webhooks):

- URL: `https://www.jmslogistics.com/api/payments/flutterwave`
- Secret hash: a long random string. Put the same value in `FLUTTERWAVE_WEBHOOK_HASH`.
- Tick "receive webhook for failed payments" too.

Use test keys on staging. Switch to live keys only for production, after the staging walkthrough passes.

## 5. Monitoring

- **Sentry:** create a Next.js project, then set `NEXT_PUBLIC_SENTRY_DSN`. For readable stack traces, also set `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT`. Add an alert rule for new issues.
- **Uptime:** point a monitor (Better Stack, UptimeRobot) at `/api/health` every minute. It returns 503 when the database is unreachable.
- **PostHog** (optional): set `NEXT_PUBLIC_POSTHOG_KEY`. Visitors are asked for consent first.

## 6. First super admin

1. Sign up at `/signup/personal` with the owner's email and confirm it.
2. In the Supabase SQL editor:

   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'super_admin' from auth.users where email = '<owner email>';
   ```

3. Sign out and back in. Set up two-factor at `/account/security/two-factor`, then open `/admin`.
4. Invite all other staff from `/admin/staff`.

## 7. Go-live gate

Open `/admin/launch` as the super admin. Launch when:

- every **Needed for launch** service is green;
- the database checks are green: rate cards confirmed, Buy & Ship fee confirmed, offices entered, no demo accounts;
- the PART C items are done or knowingly accepted, as recorded in [launch-checklist.md](launch-checklist.md).

## Releasing changes

- Every push runs `.github/workflows/ci.yml`:
  - type check, lint, unit and database tests, and the secrets audit;
  - Playwright on mobile and desktop, including axe;
  - Lighthouse CI.
- New migrations: `supabase db push` against staging first, then production. Never edit a migration that has already been applied: add a new one.
- Vercel deploys `main` to production. Pull requests get preview deployments that use the Preview (staging) variables.
- Rollback: Vercel → Deployments → previous deployment → Promote. Database changes don't roll back automatically. Write migrations so the previous app version still works with them (add columns, don't rename them).
