# Role guide

Who can do what, and where. Roles come from `public.user_roles` (staff, riders, partners) and from business membership (merchants). One person can hold several roles; the portal switcher in the account menu moves between portals.

## Customers and businesses

| Role                | Portal | Can                                                                                                                                                                        |
| ------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Customer (personal) | `/app` | Book and pay, track, saved addresses, notifications, Buy & Ship requests, claims, support tickets, the one-time identity check for high-value international shipments      |
| Business owner      | `/biz` | Everything below, always. Business verification (KYB) must be approved before live booking                                                                                 |
| Business staff      | `/biz` | Depends on permissions: **create shipments** (book, bulk upload, claims), **view billing** (wallet, invoices, analytics), **manage team**, **manage API** (keys, webhooks) |

## Partners

| Role          | Portal     | Can                                                                                                                                       |
| ------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Rider         | `/rider`   | After approval: go online, accept jobs, navigate, collect and deliver with the receiver's code, photo and signature; earnings and payouts |
| Partner admin | `/partner` | After approval: company jobs and manifests, assign the company's drivers, team, payouts                                                   |
| Partner staff | `/partner` | Work assigned jobs                                                                                                                        |

Applications are reviewed by JMS staff in `/admin/partners`. Nobody works before approval (rule A5.9).

## JMS staff (`/admin`, two-factor required)

| Role               | Scope            | Main screens                                                                                                                                                             |
| ------------------ | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Super admin        | Everything       | Everything, plus staff and roles, audit log, settings (prohibited items, offices and hubs, compliance and fees, insurance, notification templates), and launch readiness |
| Country admin      | One country      | Hub operations, exceptions, routes and rate cards, partner approvals, customers, Buy & Ship, identity checks, content, placeholders                                      |
| Office manager     | One office (hub) | Hub check-in, weighing, sorting, manifests and dispatch for their office                                                                                                 |
| Operations manager | Country or all   | Exceptions, routing and courier scheduling, routes, Buy & Ship quotes and progress                                                                                       |
| Finance officer    | All              | Finance (payments, wallets, reconciliation, refunds, payouts, credit, reports), claims, Buy & Ship fee rule                                                              |
| Support agent      | All              | Support tickets (customer replies and internal notes), claims, identity checks, customer lookup                                                                          |
| Partner manager    | All              | Business, rider and courier applications, onboarding and performance                                                                                                     |

Every staff action is written to the audit log with who, what, before, after, when and IP (rule A5.11). Super admins read it at `/admin/audit`.

## Adding staff

Super admin → `/admin/staff` → invite by email with role(s) and scope (country and/or office). The invite link expires after seven days. The new staff member sets a password, then must enrol an authenticator app before `/admin` opens.

## Approvals at a glance

| What                     | Who approves                                                | Where                       |
| ------------------------ | ----------------------------------------------------------- | --------------------------- |
| Business verification    | Super admin, country admin, partner manager                 | `/admin/partners`           |
| Rider or courier company | Super admin, country admin, partner manager                 | `/admin/partners`           |
| Sender identity check    | Super admin, country admin, support agent (never their own) | `/admin/customers/identity` |
| Claims                   | Super admin, support agent, finance officer                 | `/admin/claims`             |
| Rate card publishing     | Super admin, country admin, operations manager              | `/admin/routes/[id]`        |
| Refunds and payouts      | Super admin, finance officer                                | `/admin/finance`            |
