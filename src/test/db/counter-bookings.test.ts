import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { asUser, createTestDb, createUser, errorOf, rows, type Db } from "./harness";

let db: Db;
let staff = "";
let rateId = "";

const service = () =>
  db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ role: "service_role" })]);
const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0]!;
const request = () => crypto.randomUUID();

const booking = {
  handover: "drop_off",
  senderEmail: "walk-in@example.com",
  pickupAddress: { name: "Ada", phone: "+2348031234567", line1: "1 Market Road", city: "Calabar", countryCode: "NG" },
  deliveryAddress: { name: "Bello", phone: "+2348012345679", line1: "2 Main Street", city: "Lagos", countryCode: "NG" },
  receiverName: "Bello",
  receiverPhone: "+2348012345679",
  parcels: [
    {
      quantity: 1,
      actualGrams: 1000,
      lengthMm: 200,
      widthMm: 200,
      heightMm: 200,
      items: [{ description: "Cotton shirt", category: "parcel", quantity: 1, declaredValueMinor: 10000 }],
    },
  ],
};
const quote = async (amount: number, expires = "30 minutes") =>
  (
    await one<{ id: string }>(
      `insert into public.quotes(staff_id,route_id,rate_card_id,amount_minor,currency,breakdown,booking_data,expires_at)
       values($1,'calabar__lagos__standard',$2,$3,'NGN','{}'::jsonb,$4::jsonb,now()+$5::interval) returning id`,
      [staff, rateId, amount, JSON.stringify(booking), expires],
    )
  ).id;
const book = async (quoteId: string, method: string, receipt: string | null, requestId = request()) =>
  (
    await one<{ id: string }>("select public.book_quote_at_counter($1,$2,$3,$4,$5) as id", [
      quoteId,
      method,
      receipt,
      requestId,
      staff,
    ])
  ).id;
/** What the counters hold: money in is a debit, which this ledger writes as a minus. */
const held = async (method: string) =>
  0 -
  Number(
    (
      await one<{ n: string }>(
        `select coalesce(sum(e.amount_minor),0)::text n from public.ledger_entries e
         where e.account_id = public.system_ledger_account($1,'NGN')`,
        [`counter_${method}`],
      )
    ).n,
  );
const count = async (table: string) =>
  Number((await one<{ n: string }>(`select count(*)::text n from public.${table}`)).n);

beforeAll(async () => {
  db = await createTestDb();
  staff = await createUser(db, { email: "counter-staff@example.com" });
  await service();
  rateId = (
    await one<{ id: string }>(
      "update public.rate_cards set placeholder=false,effective_from=now()-interval '1 day' where route_id='calabar__lagos__standard' returning id",
    )
  ).id;
  await db.query("select public.publish_rate_card($1)", [rateId]);
}, 90_000);
afterAll(async () => {
  await db?.close();
});

describe("walk-in bookings at the counter", () => {
  it("books a cash customer once, with a tracking ID, invoice and balanced ledger", async () => {
    const requestId = request();
    const id = await book(await quote(450000), "cash", null, requestId);
    const s = await one<Record<string, unknown>>("select * from public.shipments where id=$1", [id]);
    expect(s).toMatchObject({
      channel: "counter",
      status: "booked",
      sender_user_id: null,
      sender_phone: "+2348031234567",
      sender_email: "walk-in@example.com",
      receiver_phone: "+2348012345679",
      paid_amount_minor: 450000,
    });
    expect(s.tracking_id).toMatch(/^JMS-NG-NG-\d{6}$/);
    expect(
      await one("select provider,status,collected_by,user_id,shipment_id from public.payments where shipment_id=$1", [
        id,
      ]),
    ).toEqual({ provider: "cash", status: "verified", collected_by: staff, user_id: null, shipment_id: id });
    expect((await db.query("select 1 from public.invoices where shipment_id=$1", [id])).rows).toHaveLength(1);
    expect((await db.query("select status from public.tracking_events where shipment_id=$1", [id])).rows).toEqual([
      { status: "booked" },
    ]);
    expect(await held("cash")).toBe(450000);
    // The same press again, even with a new quote, is the same booking.
    expect(await book(await quote(450000), "cash", null, requestId)).toBe(id);
    expect(await held("cash")).toBe(450000);
    expect(await count("shipments")).toBe(1);
  });

  it("needs a reference for transfer and POS, and takes each one once", async () => {
    await expect(book(await quote(1000), "transfer", " 12 ")).rejects.toThrow(/reference is required/);
    await expect(book(await quote(1000), "pos", null)).rejects.toThrow(/reference is required/);
    await book(await quote(2000), "transfer", "trf 0099 81");
    const before = await count("shipments");
    await expect(book(await quote(2000), "transfer", "TRF009981")).rejects.toThrow(/payments_provider_transaction/);
    expect(await count("shipments")).toBe(before);
    expect(await held("transfer")).toBe(2000);
  });

  it("refuses an expired quote, another person's quote and a method JMS has switched off", async () => {
    await expect(book(await quote(1000, "-1 minute"), "cash", null)).rejects.toThrow(/expired or not found/);
    const other = await createUser(db, { email: "other-staff@example.com" });
    const mine = await quote(1000);
    await expect(
      db.query("select public.book_quote_at_counter($1,'cash',null,$2,$3)", [mine, request(), other]),
    ).rejects.toThrow(/expired or not found/);
    await db.query("update public.counter_payment_methods set is_enabled=false where method='pos'");
    await expect(book(mine, "pos", "123456789012")).rejects.toThrow(/not accepted/);
    await expect(book(mine, "paystack", "123456789012")).rejects.toThrow(/not accepted/);
    await db.query("update public.counter_payment_methods set is_enabled=true where method='pos'");
  });

  it("hands money back through finance and takes it off the ledger once", async () => {
    const id = await book(await quote(30000), "pos", "512345678901");
    const payment = (await one<{ id: string }>("select id from public.payments where shipment_id=$1", [id])).id;
    const refund = (
      await one<{ id: string }>(
        `insert into public.refunds(payment_id,reference,amount_minor,currency,reason,requested_by)
         values($1,$2,30000,'NGN','Customer changed their mind',$3) returning id`,
        [payment, `JMSREF-${request()}`, staff],
      )
    ).id;
    expect(await held("pos")).toBe(30000);
    await db.query("select public.complete_refund($1,'')", [refund]);
    await db.query("select public.complete_refund($1,'')", [refund]);
    expect(await held("pos")).toBe(0);
    expect(await one("select status from public.payments where id=$1", [payment])).toEqual({ status: "refunded" });
  });

  it("settles a re-weigh: heavier is collected at the counter, lighter opens a refund", async () => {
    const id = await book(await quote(10000), "cash", null);
    const parcel = (await one<{ id: string }>("select id from public.shipment_parcels where shipment_id=$1", [id])).id;
    const weigh = async (amount: number) => {
      const m = await one<{ id: string }>(
        `insert into public.shipment_measurements(shipment_id,parcel_id,recorded_by,actual_grams,length_mm,width_mm,height_mm,
           old_amount_minor,new_amount_minor,currency,reason,status)
         values($1,$2,$3,2000,200,200,200,10000,$4,'NGN','Weighed again',$5) returning id`,
        [id, parcel, staff, amount, amount > 10000 ? "payment_due" : "refund_due"],
      );
      return one<{ kind: string; amount_minor: number; record_id: string }>(
        "select * from public.settle_measurement($1,$2)",
        [m.id, staff],
      );
    };
    const cash = await held("cash");
    const more = await weigh(14000);
    expect(more).toMatchObject({ kind: "charge", amount_minor: 4000 });
    const collect = () =>
      one<{ ok: boolean }>("select public.collect_balance_at_counter($1,'cash',null,$2) ok", [more.record_id, staff]);
    expect((await collect()).ok).toBe(true);
    expect((await collect()).ok).toBe(true);
    expect(await held("cash")).toBe(cash + 4000);
    expect(await weigh(9000)).toMatchObject({ kind: "refund", amount_minor: 5000 });
  });

  it("keeps every other booking tied to an account, and the counter away from clients", async () => {
    await expect(
      db.query(
        `insert into public.shipments(tracking_id,origin_city_id,destination_city_id,channel)
         values('JMS-NG-NG-999999','calabar','lagos','web')`,
      ),
    ).rejects.toThrow(/shipments_has_sender/);
    const q = await quote(1000);
    await expect(
      db.query(
        "insert into public.payments(quote_id,provider,reference,amount_minor,currency) values($1,'cash','X-1',1000,'NGN')",
        [q],
      ),
    ).rejects.toThrow(/payments_collected_at_counter|payments_has_owner/);
    await asUser(db, staff, async (tx) => {
      expect(await rows(tx, "select id from public.payments")).toEqual([]);
      expect(await rows(tx, "select id from public.shipments where channel='counter'")).toEqual([]);
      expect(await errorOf(tx, "select 1 from public.counter_payment_methods")).toMatch(/permission denied/);
      expect(
        await errorOf(tx, `select public.book_quote_at_counter('${q}','cash',null,'${request()}','${staff}')`),
      ).toMatch(/permission denied/);
    });
    await service();
  });
});
