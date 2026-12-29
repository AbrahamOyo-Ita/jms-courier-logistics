# JMS Logistics & Transport: client decisions (15 Dec 2026)

The client's answers to `docs/CLIENT_QUESTIONS_TRANSPORT.md`, verbatim, followed by how each one is built. These decisions override PART D of `docs/BUILD_PROMPT.md` where they differ.

## The client's text

> Thank you for identifying these outstanding decisions. Below are the approved business directions for JMS Logistics & Transport.
>
> **1. BRANDING**
> Our customer-facing brand is JMS Courier & Logistics. The transport platform/module will be called JMS Logistics & Transport. Maintain consistent JMS branding throughout the application.
>
> **2. BUSINESS MODEL**
> We are adopting a hybrid business model combining our own assets and licensed third-party operators.
>
> - Road: Begin with verified partner transport operators, with plans to introduce JMS-owned buses and vehicles.
> - Sea: Integrate licensed marine operators initially, while preparing for our own multipurpose passenger and cargo vessel.
> - Air: Work with accredited airlines and travel partners for scheduled passenger bookings. We are not launching as an airline or charter operator.
>
> JMS will manage customer bookings, payments, notifications, customer support, operator management and settlements.
>
> **3. LICENSING AND COMPLIANCE**
> Build an operator verification and compliance management module. All relevant licences, permits, insurance, safety documents and regulatory approvals must be verified before an operator or route is activated.
> Requirements must be checked according to the applicable transport mode and operating jurisdiction.
>
> **4. LAUNCH MODEL**
> Begin with Nigeria and introduce routes progressively.
> Administrators must be able to create routes, destinations, schedules, fares, operators and commissions from the dashboard without requiring new software development.
> Do not hardcode routes, fares or commission percentages.
>
> **5. CANCELLATION AND REFUND POLICIES**
> Build configurable cancellation and refund policies based on operator agreements, transport mode and applicable regulations.
> Refunds should be processed through the customer's JMS wallet after approval and reconciliation, where permitted.
>
> **6. LUGGAGE AND CARGO**
> Display luggage allowances before payment. Excess luggage charges must be configurable by the operator.
> Heavy goods and commercial cargo must have a separate booking and logistics fulfilment process. Passenger tickets and cargo bookings must never be treated as the same transaction.
>
> **7. COMMISSIONS AND SETTLEMENTS**
> Build an automated settlement system showing: customer payment; operator fare; JMS commission; applicable service charges; operator payable balance; settlement status; refund and transaction history.
> Commission rates will be negotiated and configured individually for each operator.
>
> **8. AIR TRANSPORT**
> Phase 17 should be designed for scheduled airline integration through accredited travel partners. We are not starting with aircraft charter operations.
> Keep the air booking interface configurable to accommodate multiple airline partners and future expansion.
>
> **FINAL INSTRUCTION**
> Proceed with the hybrid JMS Logistics & Transport architecture. Build all three transport interfaces (road, sea and air), with independent operator management, pricing, compliance, passenger booking, cargo management, wallet payment and settlement systems.
> Features that require regulatory approval or confirmed operator partnerships must remain inactive until their launch requirements are satisfied.
> Our objective is to build an integrated transport and logistics platform capable of operating nationally and expanding internationally.

## How each decision is built

Migration: `supabase/migrations/20261223020000_transport_client_decisions.sql`. Tests: `src/test/db/transport.test.ts` ("client decisions").

| #     | Decision                            | Implementation                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Branding                            | Transport screens are titled "JMS Logistics & Transport"; customer-facing pages keep JMS Courier & Logistics.                                                                                                                                                                                                                                                                                                                         |
| 2     | Hybrid model                        | Operators carry a partner type: `operator`, `airline`, `travel_partner` or `jms_fleet` (JMS-owned buses and the future vessel). Each service lists the partner types it accepts; air accepts airlines and travel partners only. Staff can create JMS fleet operators from the dashboard. Vehicles record cargo capacity for the multipurpose vessel.                                                                                  |
| 3     | Compliance by mode and jurisdiction | Required documents are kept per subject (operator, vehicle, driver, route), mode, country and partner type, and edited in the dashboard. New jurisdictions are added as new services with their own checklist. Routes stay closed until their service is live and their route permits are verified (enforced in Postgres).                                                                                                            |
| 4     | Nothing hardcoded                   | Services, terminals, routes, schedules, fares, operators, agreements, commission, policies and charges are all dashboard data. Nothing commercial is seeded; a trip can't be sold until an agreement and a policy exist.                                                                                                                                                                                                              |
| 5     | Policies and refunds                | Cancellation policies are configured per mode and jurisdiction, assigned through the operator agreement or per fare. Each policy says whether refunds need approval. Refunds wait in a pending ledger account until finance approves them (paid to the JMS wallet) or rejects them (moved to a retained account for reconciliation).                                                                                                  |
| 6     | Luggage and cargo                   | Allowance, excess rate and per-passenger ceiling are shown before payment. Operators edit excess charges directly. Luggage over the ceiling is refused at checkout and sent to the separate cargo booking, which creates an ordinary logistics shipment with its own payment.                                                                                                                                                         |
| 7     | Settlement                          | Commission comes from each operator's agreement (per mode), with an optional per-fare override. Service charges are their own revenue line. Each statement and booking shows customer payment, operator fare, commission, charges, refunds, payable and status. Statements are prepared automatically on each operator's cycle (weekly, fortnightly or monthly) and approved by finance.                                              |
| 8     | Air                                 | Scheduled flights only: no crew management, flight number required, seats assigned by JMS (or by the airline at check-in) unless a service enables seat selection, passenger ID required. Partner integrations (status, schedule import, booking API) are configured per airline or travel partner. Only adapters that exist can be switched on; a partner booking API stays inactive until a partner contract and credentials exist. |
| Final | Inactive until ready                | The activation gate needs: a live service (signed-off checklist), an open route with permits, an approved operator with current documents and an active agreement, approved vehicle and crew where the service manages crew, a confirmed fare, and a cancellation policy.                                                                                                                                                             |
