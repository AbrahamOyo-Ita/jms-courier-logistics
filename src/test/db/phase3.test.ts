import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { createTestDb, createUser, asUser, rows, type Db } from "./harness";

let db: Db;
let userId: string;
let rateId: string;
let paymentId: string;
const reference = "JMS-11111111-1111-4111-8111-111111111111";

beforeAll(async () => {
  db = await createTestDb();
  userId = await createUser(db, { email: "phase3@example.com" });
  await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ role: "service_role" })]);
  const rate = await db.query<{ id: string }>(
    "update public.rate_cards set placeholder=false,effective_from=now()-interval '1 day' where route_id='calabar__lagos__standard' returning id",
  );
  rateId = rate.rows[0]!.id;
  await db.query("select public.publish_rate_card($1)", [rateId]);
  const bookingData = {
    pickupAddress: {
      name: "Sender",
      phone: "+2348012345678",
      line1: "5 Akim Road",
      city: "Calabar",
      countryCode: "NG",
    },
    deliveryAddress: {
      name: "Receiver",
      phone: "+2348012345679",
      line1: "1 Main Street",
      city: "Lagos",
      countryCode: "NG",
    },
    receiverName: "Receiver",
    receiverPhone: "+2348012345679",
    receiverEmail: "receiver@example.com",
    parcels: [
      {
        quantity: 1,
        actualGrams: 1000,
        lengthMm: 200,
        widthMm: 200,
        heightMm: 200,
        items: [
          {
            description: "Cotton shirt",
            category: "clothing",
            quantity: 1,
            declaredValueMinor: 10000,
            originCountry: "NG",
          },
        ],
      },
    ],
  };
  const quote = await db.query<{ id: string }>(
    `insert into public.quotes(user_id,route_id,rate_card_id,amount_minor,currency,breakdown,booking_data,expires_at)
    values($1,'calabar__lagos__standard',$2,250000,'NGN','{}'::jsonb,$3::jsonb,now()+interval '30 minutes') returning id`,
    [userId, rateId, JSON.stringify(bookingData)],
  );
  const payment = await db.query<{ id: string }>(
    `insert into public.payments(quote_id,user_id,provider,reference,amount_minor,currency)
    values($1,$2,'paystack',$3,250000,'NGN') returning id`,
    [quote.rows[0]!.id, userId, reference],
  );
  paymentId = payment.rows[0]!.id;
}, 90_000);
afterAll(async () => {
  await db?.close();
});

describe("Phase 3 payment and accounting rules", () => {
  it("does not expose another customer's quote or payment", async () => {
    const stranger = await createUser(db, { email: "stranger-phase3@example.com" });
    await asUser(db, stranger, async (tx) => {
      expect(await rows(tx, "select id from public.quotes")).toEqual([]);
      expect(await rows(tx, "select id from public.payments")).toEqual([]);
    });
  });
  it("rejects a mismatched verified amount before issuing tracking", async () => {
    await expect(
      db.query("select public.finalize_verified_payment($1,'provider-1',250001,'NGN')", [paymentId]),
    ).rejects.toThrow(/mismatch/);
    const result = await db.query<{ count: string }>(
      "select count(*) from public.shipments where quote_id=(select quote_id from public.payments where id=$1)",
      [paymentId],
    );
    expect(Number(result.rows[0]!.count)).toBe(0);
  });
  it("finalizes exactly once, including parcel, item and invoice", async () => {
    const first = await db.query<{ id: string }>(
      "select public.finalize_verified_payment($1,'provider-1',250000,'NGN') as id",
      [paymentId],
    );
    const second = await db.query<{ id: string }>(
      "select public.finalize_verified_payment($1,'provider-1',250000,'NGN') as id",
      [paymentId],
    );
    expect(second.rows[0]!.id).toBe(first.rows[0]!.id);
    const shipments = await db.query<{ tracking_id: string }>("select tracking_id from public.shipments where id=$1", [
      first.rows[0]!.id,
    ]);
    expect(shipments.rows[0]!.tracking_id).toMatch(/^JMS-NG-NG-\d{6}$/);
    expect(
      (await db.query("select id from public.shipment_parcels where shipment_id=$1", [first.rows[0]!.id])).rows,
    ).toHaveLength(1);
    expect(
      (
        await db.query(
          "select i.id from public.shipment_items i join public.shipment_parcels p on p.id=i.parcel_id where p.shipment_id=$1",
          [first.rows[0]!.id],
        )
      ).rows,
    ).toHaveLength(1);
    expect(
      (await db.query("select id from public.invoices where shipment_id=$1", [first.rows[0]!.id])).rows,
    ).toHaveLength(1);
  });
  it("prevents a published rate from being changed", async () => {
    const err = await db.query("select id from public.rate_cards where id=$1", [rateId]);
    expect(err.rows).toHaveLength(1);
    await expect(db.query("update public.rate_cards set base_rate=base_rate+1 where id=$1", [rateId])).rejects.toThrow(
      /new version/,
    );
  });
  it("posts equal and opposite ledger entries and rejects direct inserts", async () => {
    const a = await db.query<{ id: string }>(
      "insert into public.ledger_accounts(code,currency) values('clearing-test','NGN') returning id",
    );
    const b = await db.query<{ id: string }>(
      "insert into public.ledger_accounts(code,currency) values('wallet-test','NGN') returning id",
    );
    const tx = await db.query<{ id: string }>(
      "select public.post_ledger_transfer('test-transfer','test',$1,$2,5000) as id",
      [a.rows[0]!.id, b.rows[0]!.id],
    );
    const sum = await db.query<{ total: string }>(
      "select sum(amount_minor)::text as total from public.ledger_entries where transaction_id=$1",
      [tx.rows[0]!.id],
    );
    expect(Number(sum.rows[0]!.total)).toBe(0);
    await expect(
      db.query("insert into public.ledger_entries(transaction_id,account_id,amount_minor) values($1,$2,1)", [
        tx.rows[0]!.id,
        a.rows[0]!.id,
      ]),
    ).rejects.toThrow(/ledger transfer/);
  });
});
