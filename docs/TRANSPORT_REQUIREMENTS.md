# Passenger transport requirements (as supplied, 15 Dec 2026)

Supplied by the client verbatim below. The build plan derived from it is PART D of `docs/BUILD_PROMPT.md`; the rules every session must follow are in `CLAUDE.md` §A9.

---

JMS LOGISTICS & TRANSPORT

Additional Product Development Requirements

1. Project Objective

Expand the existing JMS Logistics web application into an integrated logistics and passenger transportation platform supporting ROAD, SEA and AIR transportation.

The platform must enable customers to book passenger journeys, pay using their available wallet balance, receive digital tickets, track journeys and rate transportation operators.

It must also integrate passenger luggage collection with the existing JMS Logistics pickup and delivery department.

2. Main Customer Interfaces

Add two primary services to the customer application:

A. Book a Ride

- Road transportation.
- Sea transportation.
- Air transportation.

B. Send a Package

- Local deliveries.
- Interstate deliveries.
- Nationwide logistics.
- International shipping.
- Heavy luggage collection.

3. Passenger Booking Engine

Develop a booking engine that supports:

- Origin and destination selection.
- Travel dates.
- Available routes and schedules.
- Operator selection.
- Vehicle or vessel information.
- Seat availability and selection.
- Passenger details.
- Luggage declaration.
- Fare calculation.
- Wallet payment.
- Booking confirmation.
- Digital tickets with QR codes and unique references.

Prevent double booking and ensure seat inventory updates immediately after confirmed payment.

4. Luggage Integration

Allow passengers to request separate luggage collection during or after booking.

The system must:

- Capture luggage weight, dimensions and quantity.
- Capture collection and destination addresses.
- Generate a separate cargo tracking reference.
- Send the assignment to JMS Logistics dispatch.
- Allow agents to accept pickup assignments.
- Record collection evidence.
- Track luggage independently from passengers.
- Notify customers at each important stage.

Passenger tickets and cargo shipments must have independent financial and operational records.

5. Journey Management

Create a trip management system with the following statuses:

- Scheduled.
- Boarding.
- Boarding completed.
- Departed.
- In transit.
- Arrived.
- Completed.
- Delayed.
- Cancelled.

Drivers and authorized operators must be able to update trip statuses.

Integrate GPS tracking for supported road vehicles and appropriate operator status integrations for sea and air transportation.

6. Notification Engine

Automatically notify passengers when:

- Booking is confirmed.
- Boarding begins.
- Departure is approaching.
- Vehicle or vessel departs.
- Journey is in progress.
- Arrival is approaching.
- Passenger arrives.
- Journey is delayed or cancelled.

Support push notifications, SMS and email, with WhatsApp integration where available.

7. Ratings and Complaints

After a completed trip, passengers should receive a rating request.

Include:

- Driver professionalism.
- Punctuality.
- Safety.
- Vehicle cleanliness.
- Customer service.
- Overall experience.
- Written reviews.
- Complaint submission.
- Safety incident reporting.

Provide management with driver performance analytics and an investigation workflow.

8. Wallet and Financial Management

Integrate with the existing centralized wallet and ledger.

Support:

- Passenger fare payments.
- Operator settlements.
- Booking commissions.
- Logistics pickup charges.
- Cancellation fees where applicable.
- Refunds.
- Transaction receipts.
- Separate departmental revenue reports.

Use secure transaction processing, idempotent payment operations and reconciliation.

9. Administration and Permissions

Create separate dashboards for:

- Global Super Admin.
- Transport Manager.
- Road Transport Manager.
- Sea Transport Manager.
- Air Transport Manager.
- Logistics Manager.
- Dispatch Officers.
- Finance Officers.
- Customer Support.
- Drivers and Transport Partners.

Apply role-based permissions and maintain audit logs.

10. Security and Compliance

Implement identity verification, operator verification, driver licence checks, vehicle documentation, insurance records, passenger manifests, emergency contact information and secure data handling.

Do not activate any transport service until its relevant operational and regulatory requirements have been satisfied.

11. Technical Architecture

Build this as a modular extension of the existing JMS Logistics application.

Reuse the existing customer accounts, wallet infrastructure, notification services and authentication system.

Create independent modules for:

- Logistics.
- Road Transport.
- Sea Transport.
- Air Transport.
- Passenger Booking.
- Trip Management.
- Cargo Management.
- Ratings and Reviews.
- Financial Settlement.

All modules should communicate through secure APIs and share a unified management dashboard.

12. Development Priority

Preserve the existing logistics functionality and avoid disrupting the current application.

Implement and test road transport first, followed by sea and air integrations.

The finished platform must be mobile-responsive, scalable and capable of supporting nationwide operations and future international expansion.
