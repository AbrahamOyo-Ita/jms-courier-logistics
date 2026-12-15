# Runbook: failed notifications

For the on-call engineer and support leads. Notifications must reach customers within seconds of every tracking milestone (rule A5.5).

## How delivery works

1. Every tracking event inserts one row in `notification_outbox` (database trigger). It can't be skipped.
2. The scan action tries to deliver straight away. `/api/notifications/drain` (Vercel Cron, every minute) retries anything still pending.
3. For each event, each channel the recipient allows (push, SMS, email; in-app is always on) is sent once. A sent message is recorded in `notification_deliveries` (event, channel, destination), so retries never send the same message twice.
4. A failure reschedules the row with back-off: 30s, 1m, 2m, 4m … capped at one hour between tries. The reason is in `last_error`.
5. SMS goes through Termii first and falls back to Twilio. Email goes through Resend. Push uses Web Push with the VAPID keys; dead subscriptions (404/410) are removed.

Notices that aren't tied to a tracking event (Buy & Ship quotes, claim decisions, ticket replies, identity decisions) are written straight to `notifications` with a unique `source_key`, plus one email.

Business webhooks are separate: `/api/webhooks/drain` (every minute), 8 attempts over about two days. Businesses see the log and can retry from `/biz/developers`.

## Is something stuck?

In the Supabase SQL editor:

```sql
-- Pending deliveries and why
select id, event_id, attempts, next_attempt_at, last_error
from public.notification_outbox
where completed_at is null
order by created_at
limit 50;

-- Volume by error in the last day
select last_error, count(*)
from public.notification_outbox
where completed_at is null and created_at > now() - interval '1 day'
group by 1 order by 2 desc;
```

## Common causes

| `last_error` / symptom                   | Cause                                                      | Fix                                                                                               |
| ---------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `channel unavailable`                    | A channel's provider isn't configured or rejected the send | Check `/admin/launch` → Termii, Resend, Web Push. Add the missing keys and redeploy               |
| Many rows pending, `attempts` = 0        | The cron isn't running                                     | Vercel → Cron Jobs: is it enabled? Per-minute crons need the Pro plan. Check `CRON_SECRET` is set |
| Cron returns 401 in Vercel logs          | `CRON_SECRET` changed or missing                           | Set it and redeploy                                                                               |
| SMS fails for Nigerian numbers only      | Termii sender ID not approved, or balance empty            | Termii dashboard: sender ID status and balance. Twilio takes over meanwhile if configured         |
| Emails not arriving, no errors           | Domain not verified in Resend, or landing in spam          | Resend → Domains: SPF/DKIM/DMARC green. Check `EMAIL_FROM` uses the verified domain               |
| Push works on Android, not on iPhone     | iOS only delivers push to an installed PWA (iOS 16.4+)     | Not a fault: the customer must Add to Home Screen. The app explains this in `/app/notifications`  |
| Push stopped for everyone after a deploy | VAPID keys changed                                         | Put the original keys back. Never rotate VAPID keys                                               |

## Forcing a retry

Once the cause is fixed, pending rows retry by themselves. To retry immediately:

```sql
update public.notification_outbox
set next_attempt_at = now()
where completed_at is null;
```

Then call the drain once (or wait a minute):

```bash
curl -X POST https://www.jmslogistics.com/api/notifications/drain -H "Authorization: Bearer $CRON_SECRET"
```

Already-sent channels are skipped because of `notification_deliveries`, so this never duplicates messages.

## Telling customers

If an outage lasted more than 30 minutes, post on the status page (`NEXT_PUBLIC_STATUS_PAGE_URL`). Support can also see every customer's tracking timeline in `/admin/shipments/[id]`, whatever happened to the notifications.
