import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { createTestDb, createUser, asUser, errorOf, rows, type Db } from "./harness";

let db: Db;
let owner = "";
let staff = "";
let stranger = "";
let org = "";
let rateId = "";

const service = () =>
  db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ role: "service_role" })]);
const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0]!;
const bookingData = (reference: string) => ({
  reference,
  pickupAddress: { name: "Shop", phone: "+2348012345678", line1: "1 Market Road", city: "Calabar", countryCode: "NG" },
  deliveryAddress: { name: "Buyer", phone: "+2348012345679", line1: "2 Main Street", city: "Lagos", countryCode: "NG" },
  receiverName: "Buyer",
  receiverPhone: "+2348012345679",
  parcels: [
    {
      quantity: 1,
      actualGrams: 1000,
      lengthMm: 200,
      widthMm: 200,
      heightMm: 200,
      items: [{ description: "Cotton shirt", category: "clothing", quantity: 1, declaredValueMinor: 10000 }],
    },
  ],
});
async function quote(amount: number, reference = "ORDER-1") {
  return (
    await one<{ id: string }>(
      `insert into public.quotes(user_id,organization_id,route_id,rate_card_id,amount_minor,currency,breakdown,booking_data,expires_at)
       values($1,$2,'calabar__lagos__standard',$3,$4,'NGN','{}'::jsonb,$5::jsonb,now()+interval '30 minutes') returning id`,
      [owner, org, rateId, amount, JSON.stringify(bookingData(reference))],
    )
  ).id;
}
async function balance(code: "balance" | "credit") {
  return Number(
    (
      await one<{ n: string }>(
        `select coalesce(sum(e.amount_minor),0)::text as n from public.ledger_entries e
         join public.ledger_accounts a on a.id=e.account_id join public.wallets w on w.id=a.wallet_id
         where w.organization_id=$1 and a.code=$2`,
        [org, code],
      )
    ).n,
  );
}

beforeAll(async () => {
  db = await createTestDb();
  owner = await createUser(db, { email: "p7-owner@example.com" });
  staff = await createUser(db, { email: "p7-staff@example.com" });
  stranger = await createUser(db, { email: "p7-stranger@example.com" });
  await service();
  rateId = (
    await one<{ id: string }>(
      "update public.rate_cards set placeholder=false,effective_from=now()-interval '1 day' where route_id='calabar__lagos__standard' returning id",
    )
  ).id;
  await db.query("select public.publish_rate_card($1)", [rateId]);
  org = (
    await one<{ id: string }>(
      "insert into public.organizations(kind,name,country_code,status) values('merchant','Phase 7 Shop','NG','approved') returning id",
    )
  ).id;
  await db.query(
    "insert into public.organization_members(organization_id,user_id,role,permissions) values($1,$2,'merchant_owner','{}'),($1,$3,'merchant_staff','{create_shipments}')",
    [org, owner, staff],
  );
}, 90_000);
afterAll(async () => {
  await db?.close();
});

describe("Phase 7 wallet and account bookings", () => {
  it("credits a verified top-up once", async () => {
    await service();
    await db.query(
      "insert into public.wallet_topups(organization_id,requested_by,provider,reference,amount_minor,currency) values($1,$2,'paystack','JMSTOP-11111111-1111-4111-8111-111111111111',500000,'NGN')",
      [org, owner],
    );
    await expect(
      db.query("select public.finalize_wallet_topup('JMSTOP-11111111-1111-4111-8111-111111111111','tx1',499999,'NGN')"),
    ).rejects.toThrow(/mismatch/);
    await db.query("select public.finalize_wallet_topup('JMSTOP-11111111-1111-4111-8111-111111111111','tx1',500000,'NGN')");
    await db.query("select public.finalize_wallet_topup('JMSTOP-11111111-1111-4111-8111-111111111111','tx1',500000,'NGN')");
    expect(await balance("balance")).toBe(500000);
  });

  it("books from the wallet once per reference and refuses overdrafts", async () => {
    await service();
    const a = await quote(200000, "ORDER-A");
    const b = await quote(150000, "ORDER-B");
    const first = await db.query<{ shipment_id: string }>(
      "select * from public.book_quotes_on_account($1,'wallet','api-req-1',$2,'api',null)",
      [[a, b], org],
    );
    expect(first.rows).toHaveLength(2);
    const replay = await db.query<{ shipment_id: string }>(
      "select * from public.book_quotes_on_account($1,'wallet','api-req-1',$2,'api',null)",
      [[a, b], org],
    );
    expect(replay.rows.map((r) => r.shipment_id).sort()).toEqual(first.rows.map((r) => r.shipment_id).sort());
    expect(await balance("balance")).toBe(150000);
    const ref = await one<{ client_reference: string; channel: string }>(
      "select client_reference,channel from public.shipments where id=$1",
      [first.rows[0]!.shipment_id],
    );
    expect(ref.channel).toBe("api");
    expect(["ORDER-A", "ORDER-B"]).toContain(ref.client_reference);
    const c = await quote(200000, "ORDER-C");
    await expect(
      db.query("select * from public.book_quotes_on_account($1,'wallet','api-req-2',$2,'api',null)", [[c], org]),
    ).rejects.toThrow(/Insufficient wallet balance/);
  });

  it("enforces the credit limit and invoices the month", async () => {
    await service();
    const c = await quote(300000, "ORDER-CR");
    await expect(
      db.query("select * from public.book_quotes_on_account($1,'credit','credit-1',$2,'web',null)", [[c], org]),
    ).rejects.toThrow(/Credit limit/);
    await db.query(
      "insert into public.credit_limits(organization_id,currency,limit_minor,updated_by) values($1,'NGN',400000,$2)",
      [org, owner],
    );
    await db.query("select * from public.book_quotes_on_account($1,'credit','credit-1',$2,'web',null)", [[c], org]);
    expect(await balance("credit")).toBe(-300000);
    const d = await quote(200000, "ORDER-CR2");
    await expect(
      db.query("select * from public.book_quotes_on_account($1,'credit','credit-2',$2,'web',null)", [[d], org]),
    ).rejects.toThrow(/Credit limit/);

    const month = (await one<{ m: string }>("select date_trunc('month',now())::date::text as m")).m;
    const issued = await one<{ n: number }>("select public.issue_credit_invoices($1::date) as n", [month]);
    expect(issued.n).toBe(1);
    const inv = await one<{ id: string; total_minor: string }>(
      "select id,total_minor::text from public.credit_invoices where organization_id=$1",
      [org],
    );
    expect(inv.total_minor).toBe("300000");
    await db.query("select public.settle_credit_invoice($1,'paystack','tx-inv',300000,'NGN')", [inv.id]);
    expect(await balance("credit")).toBe(0);
  });

  it("refunds a cancelled wallet booking to the wallet, only before collection", async () => {
    await service();
    const before = await balance("balance");
    const s = await one<{ id: string }>(
      "select p.shipment_id as id from public.payments p where p.reference='api-req-1:1'",
    );
    const amount = Number(
      (await one<{ a: string }>("select amount_minor::text as a from public.payments where reference='api-req-1:1'")).a,
    );
    const result = await one<{ r: string }>("select public.cancel_account_shipment($1,'Order cancelled',$2) as r", [
      s.id,
      owner,
    ]);
    expect(result.r).toBe("refunded_to_account");
    expect(await balance("balance")).toBe(before + amount);
    const again = await one<{ r: string }>("select public.cancel_account_shipment($1,'x',$2) as r", [s.id, owner]);
    expect(again.r).toBe("already_cancelled");
    expect(await balance("balance")).toBe(before + amount);
  });

  it("books every row of a card-paid batch exactly once", async () => {
    await service();
    const q1 = await quote(100000, "BULK-1");
    const q2 = await quote(120000, "BULK-2");
    const batch = await one<{ id: string }>(
      "insert into public.booking_batches(organization_id,created_by,payment_method,provider,reference,currency,total_minor,row_count) values($1,$2,'card','paystack','JMSBAT-22222222-2222-4222-8222-222222222222','NGN',220000,2) returning id",
      [org, owner],
    );
    await db.query(
      "insert into public.booking_batch_rows(batch_id,row_no,quote_id,amount_minor) values($1,1,$2,100000),($1,2,$3,120000)",
      [batch.id, q1, q2],
    );
    await expect(
      db.query("select public.finalize_batch_payment('JMSBAT-22222222-2222-4222-8222-222222222222','tx-b',219999,'NGN')"),
    ).rejects.toThrow(/mismatch/);
    await db.query("select public.finalize_batch_payment('JMSBAT-22222222-2222-4222-8222-222222222222','tx-b',220000,'NGN')");
    await db.query("select public.finalize_batch_payment('JMSBAT-22222222-2222-4222-8222-222222222222','tx-b',220000,'NGN')");
    const shipments = await db.query("select id from public.shipments where batch_id=$1 and channel='bulk'", [batch.id]);
    expect(shipments.rows).toHaveLength(2);
  });
});

describe("Phase 7 webhooks, permissions and analytics", () => {
  it("queues a signed-delivery row for live endpoints subscribed to the event", async () => {
    await service();
    await db.query(
      "insert into public.webhook_endpoints(organization_id,url,events,mode,secret) values($1,'https://example.com/hook','{shipment.booked,shipment.cancelled}','live','whsec_x'),($1,'https://example.com/test','{shipment.booked}','test','whsec_y')",
      [org],
    );
    const q = await quote(50000, "HOOK-1");
    await db.query("insert into public.wallet_topups(organization_id,requested_by,provider,reference,amount_minor,currency) values($1,$2,'paystack','JMSTOP-33333333-3333-4333-8333-333333333333',50000,'NGN')", [org, owner]);
    await db.query("select public.finalize_wallet_topup('JMSTOP-33333333-3333-4333-8333-333333333333','tx3',50000,'NGN')");
    await db.query("select * from public.book_quotes_on_account($1,'wallet','hook-1',$2,'api',null)", [[q], org]);
    const deliveries = await db.query<{ event_type: string; mode: string; reference: string }>(
      "select event_type,mode,payload->>'reference' as reference from public.webhook_deliveries where payload->>'reference'='HOOK-1'",
    );
    expect(deliveries.rows).toEqual([{ event_type: "shipment.booked", mode: "live", reference: "HOOK-1" }]);
  });

  it("keeps API tables private and analytics to members", async () => {
    const hidden = await asUser(db, owner, (tx) => errorOf(tx, "select id from public.webhook_endpoints"));
    expect(hidden).toMatch(/permission denied/);
    const mine = await asUser(db, staff, (tx) =>
      rows<{ shipments: string }>(tx, "select shipments::text from public.merchant_monthly_stats($1,12)", [org]),
    );
    expect(mine.length).toBeGreaterThan(0);
    const theirs = await asUser(db, stranger, (tx) =>
      rows(tx, "select * from public.merchant_monthly_stats($1,12)", [org]),
    );
    expect(theirs).toEqual([]);
    const billing = await asUser(db, staff, (tx) => rows(tx, "select id from public.credit_invoices"));
    expect(billing).toEqual([]);
    const ownerBilling = await asUser(db, owner, (tx) => rows(tx, "select id from public.credit_invoices"));
    expect(ownerBilling).toHaveLength(1);
  });
});
