import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { createTestDb, createUser, asUser, errorOf, rows, type Db } from "./harness";

let db: Db;
let sender = "";
let rider = "";
let unapproved = "";
let partnerOrg = "";
let shipment = "";

const service = () =>
  db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ role: "service_role" })]);
async function one<T>(sql: string, params: unknown[] = []) {
  return (await db.query<T>(sql, params)).rows[0]!;
}

beforeAll(async () => {
  db = await createTestDb();
  sender = await createUser(db, { email: "dispatch-sender@example.com" });
  rider = await createUser(db, { email: "dispatch-rider@example.com" });
  unapproved = await createUser(db, { email: "dispatch-unapproved@example.com" });
  await service();
  await db.query("insert into public.user_roles(user_id,role) values($1,'rider'),($2,'rider')", [rider, unapproved]);
  await db.query(
    "insert into public.rider_applications(user_id,status,payout_verified_at) values($1,'approved',now()),($2,'submitted',null)",
    [rider, unapproved],
  );
  partnerOrg = (
    await one<{ id: string }>(
      "insert into public.organizations(kind,name,country_code,status) values('partner','Dispatch Fleet','NG','approved') returning id",
    )
  ).id;
  shipment = (
    await one<{ id: string }>(
      "insert into public.shipments(tracking_id,sender_user_id,origin_city_id,destination_city_id) values('JMS-NG-NG-910001',$1,'calabar','lagos') returning id",
      [sender],
    )
  ).id;
}, 90_000);
afterAll(async () => {
  await db?.close();
});

describe("Phase 6 dispatch", () => {
  it("offers a job to an approved rider with commission and expiry", async () => {
    await service();
    const { id } = await one<{ id: string }>(
      "select public.dispatch_delivery_job($1,'delivery',$2,null,150000,'NGN',15) as id",
      [shipment, rider],
    );
    const job = await one<{ status: string; commission_minor: string; expires: boolean }>(
      "select status,commission_minor::text,offer_expires_at > now() as expires from public.delivery_jobs where id=$1",
      [id],
    );
    expect(job).toEqual({ status: "assigned", commission_minor: "150000", expires: true });
  });

  it("reassignment cancels the previous offer so only one job is active", async () => {
    await service();
    await db.query("select public.dispatch_delivery_job($1,'delivery',null,$2,90000,'NGN',30)", [shipment, partnerOrg]);
    const active = await one<{ n: string }>(
      "select count(*)::text as n from public.delivery_jobs where shipment_id=$1 and kind='delivery' and status in ('open','assigned','in_progress')",
      [shipment],
    );
    expect(active.n).toBe("1");
  });

  it("refuses unapproved riders, line-haul to riders and client callers", async () => {
    await service();
    await expect(
      db.query("select public.dispatch_delivery_job($1,'pickup',$2,null,0,'NGN',15)", [shipment, unapproved]),
    ).rejects.toThrow(/not approved/);
    await expect(
      db.query("select public.dispatch_delivery_job($1,'line_haul',$2,null,0,'NGN',15)", [shipment, rider]),
    ).rejects.toThrow(/partner company/);
    const denied = await asUser(db, rider, (tx) =>
      errorOf(tx, "select public.dispatch_delivery_job($1,'pickup',$2,null,0,'NGN',15)", [shipment, rider]),
    );
    expect(denied).toMatch(/permission denied|Service role required/);
  });
});

describe("Phase 6 earnings ledger", () => {
  it("posts every earning and paid payout as a balanced journal", async () => {
    await service();
    const job = await one<{ id: string }>(
      "insert into public.delivery_jobs(shipment_id,kind,rider_id,status) values($1,'pickup',$2,'completed') returning id",
      [shipment, rider],
    );
    await db.query(
      "insert into public.partner_earnings(job_id,rider_id,amount_minor,currency) values($1,$2,7000,'NGN')",
      [job.id, rider],
    );
    const balanced = await one<{ n: string }>(
      "select count(*)::text as n from (select transaction_id from public.ledger_entries group by transaction_id having sum(amount_minor)<>0) x",
    );
    expect(balanced.n).toBe("0");
    const mine = await asUser(db, rider, (tx) =>
      rows<{ earned_minor: string; available_minor: string }>(
        tx,
        "select earned_minor::text,available_minor::text from public.my_earnings_balances()",
      ),
    );
    expect(mine).toEqual([{ earned_minor: "7000", available_minor: "7000" }]);

    const payout = await asUser(db, rider, async (tx) => {
      const [r] = await rows<{ id: string }>(tx, "select public.request_partner_payout($1,null,5000,'NGN') as id", [
        rider,
      ]);
      const over = await errorOf(tx, "select public.request_partner_payout($1,null,3000,'NGN')", [rider]);
      return { id: r!.id, over };
    });
    expect(payout.over).toMatch(/Insufficient earned balance/);

    await service();
    const req = await one<{ id: string }>(
      "insert into public.partner_payout_requests(rider_id,requested_by,amount_minor,currency,status) values($1,$1,5000,'NGN','processing') returning id",
      [rider],
    );
    await db.query("update public.partner_payout_requests set status='paid' where id=$1", [req.id]);
    const after = await asUser(db, rider, (tx) =>
      rows<{ earned_minor: string }>(tx, "select earned_minor::text from public.my_earnings_balances()"),
    );
    expect(after).toEqual([{ earned_minor: "2000" }]);
    // Earnings never count towards the spendable customer wallet balance.
    const wallet = await one<{ balance: string }>(
      "select coalesce(sum(balance_minor),0)::text as balance from public.wallet_balances where user_id=$1",
      [rider],
    );
    expect(wallet.balance).toBe("0");
  });
});
