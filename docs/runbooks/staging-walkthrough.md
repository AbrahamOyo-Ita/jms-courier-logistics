# Runbook: staging walkthrough

Run this on the **staging** deployment, with provider **test** keys, before every launch and after any change to payments, tracking or notifications. Allow about an hour. Tick each step; anything that fails blocks the release.

## 0. Prepare

```bash
# .env.staging holds the STAGING project's values (never production)
node --env-file=.env.staging scripts/demo-data.mjs --staging
```

The script prints one password for all demo accounts (`<role>@demo.jmslogistics.test`): customer, merchant, rider, partner, super-admin, ops, hub, finance, support. On first visit to `/admin`, staff accounts must enrol an authenticator app. Use one phone for the walkthrough.

Then run the automated flows:

```bash
E2E_STAGING=1 PLAYWRIGHT_BASE_URL=https://<staging-domain> DEMO_PASSWORD=<printed> \
E2E_API_KEY=<test key from /biz/developers as merchant> \
pnpm exec playwright test e2e/staging --project=desktop-chrome
```

They cover:

- sign-up (personal, business, rider, courier);
- customer sign-in;
- bulk upload pricing;
- API booking with a test key;
- claim submission.

## 1. Booking and paying (customer, phone)

1. Sign in as `customer@…`. Install the app (Android: browser menu → Install; iPhone: Share → Add to Home Screen).
2. `/ship`: Calabar → Lagos, 2 kg parcel, choose a tier, continue through sender and receiver, review.
3. Pay with the Paystack test card (Paystack docs → Test cards, "successful" card, any future expiry and CVV).
4. ✅ You return to the shipment page with a `JMS-NG-NG-…` tracking ID, a **booked** event, a push, an email and an in-app notification.
5. Repeat with an international route (if one is active) to see the duties notice. Payment stays disabled until it is accepted.

## 2. Hub check-in to proof of delivery

1. Sign in as `hub@…` (desktop). `/admin/hub` → check in the shipment from step 1: scan the label QR with the phone camera, or type the tracking ID.
2. Re-weigh it 0.5 kg heavier.
   - ✅ The customer is asked to pay the difference (`JMSADJ-` checkout).
   - Pay it with the test card.
3. Sort it and add it to a manifest. Dispatch the manifest.
4. As `ops@…`, assign the delivery job to the demo rider.
5. On a second phone, sign in as `rider@…`, go online, accept the job.
   - ✅ The "Keep JMS open while on a delivery" banner shows, and the screen stays awake.
6. Mark it out for delivery.
   - ✅ The customer gets a push and an SMS with the six-digit delivery code.
   - ✅ The customer sees the rider moving on the map.
7. Complete delivery with the code, a photo and a signature.
   - ✅ Status is **delivered**, with proof of delivery visible to the customer.
8. Turn on flight mode on the rider phone, scan a status, turn it off.
   - ✅ The queued action syncs when the connection returns.

## 3. Business

1. As `merchant@…`:
   - top up the wallet with a test card;
   - upload the bulk template with 3 rows and pay from the wallet;
   - download the bulk labels PDF.
2. `/biz/developers`:
   - create a test key and a webhook endpoint (use webhook.site);
   - book through the API.
   - ✅ The webhook receives signed events.

## 4. Support, claims, Buy & Ship, identity

1. As customer, open a support ticket. As `support@…`, reply to the customer.
   - ✅ The customer is notified and sees the reply.
2. As customer, file a claim with a photo. As `support@…`, approve it.
   - ✅ The customer is notified.
3. As `super-admin@…`, confirm the Buy & Ship fee for NGN in `/admin/settings/compliance`. Then:
   - as `ops@…`, quote the seeded request;
   - as customer, pay it (wallet or test card);
   - as ops, move it to purchased, received at hub, shipped (link the step 1 shipment) and delivered.
4. As customer, submit the identity check with test photos. As `support@…`, approve it.

## 5. Finance and admin

1. As `finance@…`, download Paystack's test transaction export and upload it to `/admin/finance/reconciliation`.
   - ✅ No unexplained rows.
2. Refund one test booking.
   - ✅ The status updates by webhook.
3. As `super-admin@…`, open `/admin/audit`.
   - ✅ Every action above is listed with actor, before and after.
4. Open `/admin/launch`. Every staging service shows **Configured**.

## 6. Clean up

Staging is disposable. To start fresh: `supabase db reset --linked` **while linked to the staging project**, then `supabase db push --include-seed`. Production never receives demo data: the seed script refuses to run against it, and `/admin/launch` flags any demo account it finds.
