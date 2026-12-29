# Where to find JMS Logistics & Transport

Every transport screen, who can open it, and how to try it.

## Try it locally (no Supabase needed)

1. Run `pnpm dev` and open http://localhost:3000.
2. Open any portal, for example http://localhost:3000/app. In local dev you are signed in as a **dev persona** (default: every role, approved).
3. Use the **persona switcher** in the app shell to view the app as another person:
   - Customer
   - Driver (approved / under review)
   - Transport operator (approved / under review)
   - Transport manager
   - Road transport manager

Dev preview shows every screen and menu. Booking, approving and paying need a real Supabase project; until then the staff screens show a "preview" note instead of data. Dev personas never work on Vercel production.

## Public pages

| Page                            | What it is                                                          |
| ------------------------------- | ------------------------------------------------------------------- |
| `/services/passenger-transport` | Service page (Services menu, home page carousel, /services, footer) |
| `/partners/apply/operator`      | Operators, airlines and travel partners apply                       |
| `/partners/apply/driver`        | Drivers and captains apply                                          |

## Customers (`/app`)

| Screen                    | What it does                                                        |
| ------------------------- | ------------------------------------------------------------------- |
| `/app` → Book a Ride card | Entry point on the customer home                                    |
| `/app/ride`               | Search road, sea or air trips                                       |
| `/app/ride/[trip]`        | Seat map (or passenger count for flights), luggage, terms, pay      |
| `/app/trips`              | My trips: tickets with QR, live trip, cancel, rate, report, receipt |
| `/app/wallet`             | Wallet balance and top-up                                           |

## Drivers and captains (`/driver`)

Trips, passenger manifest, trip status, location sharing, QR boarding scanner (works offline), profile and documents.

## Operators and partners (`/operator`)

Dashboard, trips and scheduling, fleet, drivers, fares and luggage charges, complaints, settlements with per-booking breakdown, company documents and agreements.

## JMS staff (`/admin/transport`)

| Screen                         | Who                                                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `/admin/transport` dashboard   | Transport managers, finance, support                                                                                |
| `/admin/transport/services`    | Transport managers: services, compliance checklists, required documents, new jurisdictions                          |
| `/admin/transport/approvals`   | Transport managers: operators, vehicles, drivers, route permits; add partners                                       |
| `/admin/transport/network`     | Transport managers: terminals, routes, route permits, fares                                                         |
| `/admin/transport/commercial`  | Transport managers and finance: agreements, cancellation policies, service charges, settlement cycles, integrations |
| `/admin/transport/trips`       | Transport managers and support: trips, manifests, staff scheduling                                                  |
| `/admin/transport/cases`       | Transport managers and support: complaints and incidents                                                            |
| `/admin/transport/performance` | Transport managers: driver performance                                                                              |
| `/admin/transport/ratings`     | Transport managers and support: review moderation                                                                   |
| `/admin/transport/finance`     | Finance: revenue, refund approvals, operator balances, statements                                                   |

Staff roles: `transport_manager` (all modes), `road_transport_manager`, `sea_transport_manager`, `air_transport_manager`, plus `super_admin`, `finance_officer` and `support_agent` where listed. A `super_admin` grants them at `/admin/staff`.

## Order to set it up for real

1. **Services:** confirm each checklist item for the service, record the evidence, then switch the service live.
2. **Approvals:** approve the operator, vehicles and drivers and verify their documents (or add a partner directly).
3. **Agreements & policies:**
   - a default cancellation policy for the mode
   - an active agreement for the operator
   - any service charges
4. **Network:** add terminals and routes, then upload and verify the route permits and open the route.
5. **Fares:** the operator proposes a fare and you confirm it, or staff set and confirm it on the network page.
6. **Trips:** the operator or staff schedules trips.
7. Customers can now book.
