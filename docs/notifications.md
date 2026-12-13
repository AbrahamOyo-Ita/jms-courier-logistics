# JMS notifications and email preflight

## Preferences and delivery

Notification preferences are stored per account and portal in `notification_preferences`. The notification delivery migration adds `in_app_notifications` and `push_subscriptions`. For a disposable local database only (this resets local Supabase data and requires Docker), apply all migrations with:

```sh
corepack pnpm db:start
corepack pnpm db:reset
```

For a linked non-production project, first verify the project ref and take the normal database backup, then apply migrations with `corepack pnpm exec supabase db push`. Do not point this command at production without an approved rollout. RLS limits preference, inbox and device-subscription access to the signed-in owner. In-app writes and Web Push sends use the service-role client on the server only. The inbox is available under each portal's `/notifications` route; the bell shows the current portal's unread count.

`notify(event)` resolves the recipient's `portal` (or infers one from the typed event), reads saved settings server-side, and fans out enabled channels concurrently. A missing preference row uses defaults. If saved settings cannot be checked, optional event groups fail closed; security, one-time-code, payment-receipt and legal groups remain mandatory. Adapter results distinguish sent, skipped and failed channels.

Configure only the providers enabled for the deployment:

- **Email:** `RESEND_API_KEY`, `EMAIL_FROM`, and a real `NEXT_PUBLIC_SITE_URL` (localhost delivery is rejected).
- **SMS:** `TERMII_API_KEY` and approved `TERMII_SENDER_ID=JMS`. SMS copy is validated at 160 characters before delivery.
- **Web Push:** `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT`. Keep the private key secret. Users opt in from a portal's notification settings; the browser's service worker handles display and same-origin deep links. iPhone push requires iOS 16.4+ and JMS added to the Home Screen.
- **Database delivery:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and server-only `SUPABASE_SERVICE_ROLE_KEY`.

Never add live provider credentials to `.env.example`. Check the returned `NotifyResult` and provider logs when investigating a skipped or failed channel.

## Email template preflight

The 86 React Email templates are previewable at `/dev/emails` in light and dark mode. The gallery is hidden in production unless `ENABLE_DEV_EMAILS=true`; keep it off for normal production deployments. Empty-state previews use the same rule with `ENABLE_DEV_EMPTY_STATES`.

Run these gates before a release:

```sh
corepack pnpm email:lint
corepack pnpm email:spam
# or both:
corepack pnpm email:check
```

The lint gate validates all 86 sample schemas and renders every template in both themes. It checks `lang="en"`, the 600px layout, image alt text, presentation-table CTAs, minimum 16px primary copy and WCAG AA contrast for the primary copy. The spam preflight checks concise subjects/previews, common high-risk copy patterns and unsubscribe behavior; marketing templates require a recipient-specific, functional unsubscribe URL, which is also included in the `List-Unsubscribe` header, while transactional templates do not render an unsubscribe link.

These automated checks are not a substitute for live deliverability testing. Before launch, configure and verify SPF, DKIM and DMARC for the sending domain, send test messages through Resend to major mailbox providers, check headers and mobile/Outlook rendering, and review any provider spam/reputation warnings. Actual sending requires approved sender identity and provider credentials.
