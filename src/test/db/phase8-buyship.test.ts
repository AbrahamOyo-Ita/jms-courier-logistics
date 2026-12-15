import { readFileSync } from "node:fs";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { asAnon, asUser, createTestDb, createUser, errorOf, rows, type Db } from "./harness";

let db: Db;
let customer = "";
let other = "";
let staff = "";

const service = () =>
  db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ role: "service_role" })]);
const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0]!;
const walletBalance = async (user: string) =>
  Number(
    (
      await one<{ n: string }>(
        `select coalesce(sum(e.amount_minor),0)::text n from public.ledger_entries e
         join public.ledger_accounts a on a.id=e.account_id join public.wallets w on w.id=a.wallet_id
         where w.user_id=$1 and a.code='balance' and w.currency='NGN'`,
        [user],
      )
    ).n,
  );
const held = async () =>
  Number(
    (
      await one<{ n: string }>(
        `select coalesce(sum(e.amount_minor),0)::text n from public.ledger_entries e
         where e.account_id=public.system_ledger_account('buy_ship_held','NGN')`,
      )
    ).n,
  );
async function request(user = customer) {
  const r = await one<{ id: string; reference: string }>(
    `insert into public.buy_ship_requests(user_id,destination_city_id,delivery_address,currency)
     values($1,'lagos','{"name":"Ada","line1":"2 Main Street"}'::jsonb,'NGN') returning id,reference`,
    [user],
  );
  await db.query(
    `insert into public.buy_ship_items(request_id,product_url,description,quantity,unit_price_minor,price_currency)
     values($1,'https://shop.example.com/p/1','Running shoes',1,8999,'USD')`,
    [r.id],
  );
  return r;
}
const quote = (id: string) =>
  db.query("select public.quote_buy_ship_request($1,6000000,1500000,250000,now()+interval '2 days','Rate on quote day',$2)", [id, staff]);

beforeAll(async () => {
  db = await createTestDb();
  customer = await createUser(db, { email: "p8-customer@example.com" });
  other = await createUser(db, { email: "p8-other@example.com" });
  staff = await createUser(db, { email: "p8-staff@example.com" });
  await service();
  await db.query("insert into public.user_roles(user_id,role) values($1,'super_admin')", [staff]);
}, 90_000);
afterAll(async () => {
  await db?.close();
});

describe("Phase 8 Buy & Ship", () => {
  it("refuses to quote while the fee rule is a placeholder, then prices from the confirmed rule", async () => {
    const r = await request();
    expect(r.reference).toMatch(/^BS-\d{6}$/);
    await expect(quote(r.id)).rejects.toThrow(/not confirmed/);
    await db.query("update public.buy_ship_fee_rules set is_placeholder=false where currency='NGN'");
    await quote(r.id);
    const q = await one<{ status: string; service_fee_minor: string; total_minor: string }>(
      "select status,service_fee_minor::text,total_minor::text from public.buy_ship_requests where id=$1",
      [r.id],
    );
    // 10% of 60,000.00 = 6,000.00 is above the 5,000.00 minimum.
    expect(q).toEqual({ status: "quoted", service_fee_minor: "600000", total_minor: String(6000000 + 600000 + 1500000 + 250000) });
    const small = await one<{ fee: string }>("select public.buy_ship_fee('NGN',100000)::text fee");
    expect(small.fee).toBe("500000");
  });

  it("confirms a card payment once, exact amount only, and holds the money on the ledger", async () => {
    const r = await request();
    await quote(r.id);
    await db.query("update public.buy_ship_requests set payment_reference='JMSBUY-test-1',payment_provider='paystack' where id=$1", [r.id]);
    const total = 6000000 + 600000 + 1500000 + 250000;
    await expect(db.query("select public.finalize_buy_ship_payment('JMSBUY-test-1','tx1',$1,'NGN')", [total - 1])).rejects.toThrow(/mismatch/);
    const before = await held();
    await db.query("select public.finalize_buy_ship_payment('JMSBUY-test-1','tx1',$1,'NGN')", [total]);
    await db.query("select public.finalize_buy_ship_payment('JMSBUY-test-1','tx1',$1,'NGN')", [total]);
    expect((await held()) - before).toBe(total);
    const events = await db.query<{ status: string }>("select status from public.buy_ship_events where request_id=$1 order by id", [r.id]);
    expect(events.rows.map((e) => e.status)).toEqual(["quoted", "paid"]);
  });

  it("pays from the wallet without overdraft and refunds to the wallet on cancellation", async () => {
    const r = await request();
    await quote(r.id);
    expect((await one<{ s: string }>("select public.pay_buy_ship_from_wallet($1,$2) s", [r.id, customer])).s).toBe("insufficient_funds");
    const account = (await one<{ id: string }>("select public.ensure_wallet_account($1,null,'NGN') id", [customer])).id;
    await db.query("select set_config('jms.ledger_write','on',false)");
    const tx = (await one<{ id: string }>("insert into public.ledger_transactions(reference,kind) values('seed-p8','test') returning id")).id;
    await db.query(
      "insert into public.ledger_entries(transaction_id,account_id,amount_minor) values($1,public.system_ledger_account('card_receipts','NGN'),-10000000),($1,$2,10000000)",
      [tx, account],
    );
    await db.query("select set_config('jms.ledger_write','off',false)");
    await expect(db.query("select public.pay_buy_ship_from_wallet($1,$2)", [r.id, other])).rejects.toThrow(/not found/);
    expect((await one<{ s: string }>("select public.pay_buy_ship_from_wallet($1,$2) s", [r.id, customer])).s).toBe("paid");
    expect(await walletBalance(customer)).toBe(10000000 - 8350000);
    expect((await one<{ s: string }>("select public.cancel_buy_ship_request($1,'Store out of stock',$2) s", [r.id, staff])).s).toBe("refunded_to_wallet");
    expect(await walletBalance(customer)).toBe(10000000);
    expect((await one<{ s: string }>("select public.cancel_buy_ship_request($1,'again',$2) s", [r.id, staff])).s).toBe("already_cancelled");
  });

  it("moves forward one step at a time and keeps history append-only", async () => {
    const r = await request();
    await quote(r.id);
    await db.query("update public.buy_ship_requests set payment_reference='JMSBUY-test-2' where id=$1", [r.id]);
    await db.query("select public.finalize_buy_ship_payment('JMSBUY-test-2','tx2',8350000,'NGN')");
    await expect(db.query("select public.advance_buy_ship_request($1,'shipped',null,$2)", [r.id, staff])).rejects.toThrow(/Next step/);
    await expect(db.query("select public.advance_buy_ship_request($1,'purchased',null,$2)", [r.id, staff])).rejects.toThrow(/store order/);
    await db.query("select public.advance_buy_ship_request($1,'purchased','Ordered',$2,'AMZ-123')", [r.id, staff]);
    expect((await one<{ s: string }>("select public.cancel_buy_ship_request($1,'Too late',$2) s", [r.id, staff])).s).toBe("not_cancellable");
    await expect(db.query("update public.buy_ship_events set note='x' where request_id=$1", [r.id])).rejects.toThrow();
  });

  it("shows customers only their own requests and keeps HS codes public", async () => {
    await request(other);
    const mine = await asUser(db, customer, (tx) => rows<{ user_id: string }>(tx, "select user_id from public.buy_ship_requests"));
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((r) => r.user_id === customer)).toBe(true);
    const items = await asUser(db, other, (tx) => rows(tx, "select i.* from public.buy_ship_items i join public.buy_ship_requests r on r.id=i.request_id where r.user_id<>$1", [other]));
    expect(items).toEqual([]);
    expect(await asUser(db, customer, (tx) => errorOf(tx, "update public.buy_ship_requests set status='delivered'"))).toMatch(/permission denied/);
    const hs = await asAnon(db, (tx) => rows<{ n: number }>(tx, "select count(*)::int n from public.hs_codes"));
    const json = JSON.parse(readFileSync("src/lib/customs/hs-codes.json", "utf8")) as unknown[];
    expect(hs[0]!.n).toBe(json.length);
  });
});

describe("Phase 8 compliance and cases", () => {
  it("keeps identity checks and claim evidence private", async () => {
    await db.query(
      `insert into public.sender_kyc(user_id,full_name,date_of_birth,id_type,id_number_last4,document_path)
       values($1::uuid,'Ada Obi','1990-01-01','nin','1234',$1::text||'/doc.jpg')`,
      [customer],
    );
    expect(await asUser(db, customer, (tx) => rows(tx, "select user_id from public.sender_kyc"))).toHaveLength(1);
    expect(await asUser(db, other, (tx) => rows(tx, "select user_id from public.sender_kyc"))).toHaveLength(0);
    expect(await asUser(db, staff, (tx) => rows(tx, "select user_id from public.sender_kyc"))).toHaveLength(1);
    await expect(
      db.query(
        `insert into public.sender_kyc(user_id,full_name,date_of_birth,id_type,id_number_last4,document_path)
         values($1::uuid,'Bad Path','1990-01-01','nin','1234',$2::text||'/doc.jpg')`,
        [other, customer],
      ),
    ).rejects.toThrow();
  });

  it("allows generic notifications with exactly one source", async () => {
    await db.query("insert into public.notifications(user_id,source_key,title,body,href) values($1,'buyship:x:quoted','Quote ready','Pay to continue','/app/buy-and-ship')", [customer]);
    await expect(
      db.query("insert into public.notifications(user_id,title,body,href) values($1,'No source','x','/app')", [customer]),
    ).rejects.toThrow(/notification_source/);
    await db.query(
      "insert into public.notifications(user_id,source_key,title,body,href) values($1,'buyship:x:quoted','Quote ready','dup','/app') on conflict do nothing",
      [customer],
    );
    expect(Number((await one<{ n: string }>("select count(*)::text n from public.notifications where source_key='buyship:x:quoted'")).n)).toBe(1);
  });
});
