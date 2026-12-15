# Runbook: payments

For finance officers and the on-call engineer. Money is stored in minor units (kobo, pesewas) with a currency code. Every movement is a balanced double-entry journal (rules A5.6, A5.7). Nobody edits ledger rows; corrections are new entries.

## How a payment is confirmed

1. The customer pays on Paystack (NGN) or Flutterwave (GHS). The app creates the checkout with a reference whose prefix says what it is for:

   | Prefix     | Pays for                            |
   | ---------- | ----------------------------------- |
   | `JMS-`     | A booking (web or wizard)           |
   | `JMSADJ-`  | A balance due after hub re-weighing |
   | `JMSTOP-`  | A business wallet top-up            |
   | `JMSBAT-`  | A bulk upload batch                 |
   | `JMSCINV-` | A monthly credit invoice            |
   | `JMSBUY-`  | A Buy & Ship request                |

2. Confirmation arrives two ways, and whichever comes first wins:
   - the customer's browser returns to the callback URL;
   - the provider's webhook (`/api/payments/paystack`, `/api/payments/flutterwave`).
3. Either way, the server **re-verifies the transaction with the provider's API**. Amount, currency and status must match exactly. Only then does it post the ledger journal. Everything is keyed on the reference, so retries and duplicate webhooks do nothing.

## "The customer paid but nothing happened"

1. Find the reference: the customer's receipt email from the provider, or the provider dashboard (search by email or phone).
2. Open `/admin/finance/reconciliation` and upload the provider's transaction export for the day. The report lists:
   - **Provider paid, JMS not confirmed:** usually the webhook never arrived and the customer closed the tab.
   - **Amount or currency mismatch:** the payment is held, never auto-applied.
   - **JMS paid, missing from export:** check the export's date range first.
3. For "provider paid, JMS not confirmed": check the provider's webhook log for failures, then resend the webhook from the provider dashboard. That's safe, because processing is idempotent. The record updates within seconds.
4. For a mismatch: don't adjust anything by hand. Refund the payment in full from `/admin/finance/refunds` and ask the customer to pay again. Note it in the support ticket.

## Refunds

- `/admin/finance/refunds` (super admin, finance officer). Card refunds go back through the provider. Status updates arrive by webhook (`refund.processed` and similar).
- Business wallet and credit-line payments cancelled through the API are refunded to the account at once. Card payments become a refund request for finance.
- A paid Buy & Ship request that staff cancel is refunded to the **customer's JMS wallet** (journal `buyship-refund:<id>`). If the customer wants it on their card instead, refund the wallet amount out through `/admin/finance/refunds`.

## Payouts (riders and partner companies)

- `/admin/finance/payouts`. Payouts use Paystack Transfers (Nigerian bank accounts only for now; see placeholders #39).
- Bank accounts are verified with Paystack's resolve-account before they can be used.
- Each transfer is re-verified with Paystack. Status moves to **paid**, **rejected** (failed) or **reversed**. For a rejected or reversed payout, check the bank details with the earner before approving a new request.

## Daily checks (finance officer)

1. `/admin/finance/reconciliation`: yesterday's export from both providers, zero unexplained rows.
2. `/admin/finance/wallets`: no wallet below zero (the database prevents it; any hit is a bug to report).
3. `/admin/finance/refunds`: nothing stuck in "processing" for more than 3 days.

## Provider outage

- Checkout creation fails with a friendly message, and bookings stay as unpaid drafts. Nothing is lost.
- When the provider recovers, customers can pay from their draft. Webhooks queued by the provider arrive late and are processed normally.
- Business customers can keep booking through the wallet or credit line, which doesn't depend on the providers.

## Keys and webhooks

See [environment.md](../environment.md) for where each key comes from, and [deployment.md](../deployment.md#4-payment-providers) for webhook URLs. If webhooks start returning 401, the signing secret in Vercel doesn't match the provider's. Fix it there and resend the failed webhooks from the provider dashboard.
