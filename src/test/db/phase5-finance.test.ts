// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asUser, createTestDb, createUser, errorOf, rows, type Db } from "./harness";

/**
 * Phase 5 money rules on the real migrations: wallets never go negative, re-weighing opens exactly one adjustment, refunds close payments and claims.
 */
let db: Db;
let userId: string;
let shipmentId: string;
let paymentId: string;
let parcelId: string;

const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0]!;

async function measure(newAmount: number) {
  const m = await one<{ id: string }>(
    `insert into public.shipment_measurements(shipment_id,parcel_id,recorded_by,actual_grams,length_mm,width_mm,height_mm,
       old_amount_minor,new_amount_minor,currency,reason,status)
     values($1,$2,$3,2000,200,200,200,250000,$4,'NGN','Hub scale reading','accepted') returning id`,
    [shipmentId, parcelId, userId, newAmount],
  );
  return one<{ kind: string; amount_minor: string; record_id: string | null }>(
    "select * from public.settle_measurement($1,$2)",
    [m.id, userId],
  );
}

beforeAll(async () => {
  db = await createTestDb();
  userId = await createUser(db, { email: "finance@example.com" });
  await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ role: "service_role" })]);
  const rate = await one<{ id: string }>(
    "update public.rate_cards set placeholder=false,effective_from=now()-interval '1 day' where route_id='calabar__lagos__standard' returning id",
  );
  await db.query("select public.publish_rate_card($1)", [rate.id]);
  const booking = {
    pickupAddress: { name: "S", phone: "+2348012345678", line1: "1 Road", city: "Calabar", countryCode: "NG" },
    deliveryAddress: { name: "R", phone: "+2348012345679", line1: "2 Road", city: "Lagos", countryCode: "NG" },
    receiverName: "R",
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
  };
  const quote = await one<{ id: string }>(
    `insert into public.quotes(user_id,route_id,rate_card_id,amount_minor,currency,breakdown,booking_data,expires_at)
     values($1,'calabar__lagos__standard',$2,250000,'NGN','{}'::jsonb,$3::jsonb,now()+interval '30 minutes') returning id`,
    [userId, rate.id, JSON.stringify(booking)],
  );
  const pay = await one<{ id: string }>(
    `insert into public.payments(quote_id,user_id,provider,reference,amount_minor,currency)
     values($1,$2,'paystack','JMS-22222222-2222-4222-8222-222222222222',250000,'NGN') returning id`,
    [quote.id, userId],
  );
  paymentId = pay.id;
  shipmentId = (await one<{ id: string }>("select public.finalize_verified_payment($1,'tx-1',250000,'NGN') as id", [paymentId])).id;
  parcelId = (await one<{ id: string }>("select id from public.shipment_parcels where shipment_id=$1", [shipmentId])).id;
}, 60_000);
afterAll(async () => {
  await db?.close();
});

describe("wallets", () => {
  let account: string;
  it("creates one wallet account per owner and currency", async () => {
    account = (await one<{ id: string }>("select public.ensure_wallet_account($1,null,'NGN') as id", [userId])).id;
    const again = await one<{ id: string }>("select public.ensure_wallet_account($1,null,'NGN') as id", [userId]);
    expect(again.id).toBe(account);
  });

  it("never lets a wallet go below zero, and is idempotent on the reference", async () => {
    const expense = (await one<{ id: string }>("select public.system_ledger_account('earnings_expense','NGN') as id")).id;
    const clearing = (await one<{ id: string }>("select public.system_ledger_account('payouts_clearing','NGN') as id")).id;
    await db.query("select public.post_wallet_transfer('earn:1','earning',$1,$2,5000)", [expense, account]);
    await db.query("select public.post_wallet_transfer('earn:1','earning',$1,$2,5000)", [expense, account]);
    const bal = await one<{ balance_minor: string }>(
      "select balance_minor from public.wallet_balances where user_id=$1 and currency='NGN'",
      [userId],
    );
    expect(Number(bal.balance_minor)).toBe(5000);
    await expect(
      db.query("select public.post_wallet_transfer('pay:x','payout',$1,$2,5001)", [account, clearing]),
    ).rejects.toThrow(/Insufficient/);
  });

  it("shows a customer only their own wallet balance", async () => {
    const stranger = await createUser(db, { email: "stranger-finance@example.com" });
    await asUser(db, stranger, async (tx) => {
      expect(await rows(tx, "select wallet_id from public.my_wallet_balances()")).toEqual([]);
      expect(await errorOf(tx, "select 1 from public.wallet_balances")).toMatch(/permission denied/);
    });
    await asUser(db, userId, async (tx) => {
      expect(await rows(tx, "select wallet_id from public.my_wallet_balances()")).toHaveLength(1);
    });
  });
});

describe("re-weighing adjustments and refunds", () => {
  it("opens a balance charge when heavier, replacing any earlier open one", async () => {
    const first = await measure(300000);
    expect(first.kind).toBe("charge");
    expect(Number(first.amount_minor)).toBe(50000);
    const second = await measure(320000);
    expect(Number(second.amount_minor)).toBe(70000);
    const open = await db.query("select id from public.balance_charges where shipment_id=$1 and status='pending'", [
      shipmentId,
    ]);
    expect(open.rows).toHaveLength(1);
  });

  it("marks a verified balance charge paid once, and only for the exact amount", async () => {
    const c = await one<{ id: string }>("select id from public.balance_charges where status='pending'");
    expect((await one<{ ok: boolean }>("select public.mark_balance_charge_paid($1,'paystack','tx-2',69999,'NGN') ok", [c.id])).ok).toBe(false);
    expect((await one<{ ok: boolean }>("select public.mark_balance_charge_paid($1,'paystack','tx-2',70000,'NGN') ok", [c.id])).ok).toBe(true);
    expect(Number((await one<{ n: string }>("select public.shipment_net_paid($1) n", [shipmentId])).n)).toBe(320000);
    expect((await measure(320000)).kind).toBe("none");
  });

  it("opens a refund when lighter and completes it into the payment status", async () => {
    const r = await measure(250000);
    expect(r.kind).toBe("refund");
    expect(Number(r.amount_minor)).toBe(70000);
    await db.query("update public.refunds set status='processing' where id=$1", [r.record_id]);
    await db.query("select public.complete_refund($1,'rf_1')", [r.record_id]);
    await db.query("select public.complete_refund($1,'rf_1')", [r.record_id]);
    expect((await one<{ status: string }>("select status from public.refunds where id=$1", [r.record_id])).status).toBe(
      "completed",
    );
    expect((await one<{ status: string }>("select status from public.payments where id=$1", [paymentId])).status).toBe(
      "verified",
    );
  });

  it("closes a claim when its refund completes", async () => {
    const claim = await one<{ id: string }>(
      `insert into public.claims(shipment_id,claimant_user_id,kind,description,status,approved_amount_minor,currency)
       values($1,$2,'damaged','Box crushed in transit, item broken','approved',10000,'NGN') returning id`,
      [shipmentId, userId],
    );
    const refund = await one<{ id: string }>(
      `insert into public.refunds(payment_id,claim_id,reference,amount_minor,currency,reason,requested_by,status)
       values($1,$2,'JMSREF-' || gen_random_uuid(),10000,'NGN','Claim payout',$3,'processing') returning id`,
      [paymentId, claim.id, userId],
    );
    await db.query("select public.complete_refund($1,'rf_2')", [refund.id]);
    expect((await one<{ status: string }>("select status from public.claims where id=$1", [claim.id])).status).toBe("paid");
  });

  const approvedClaim = async (kind: string) =>
    (
      await one<{ id: string }>(
        `insert into public.claims(shipment_id,claimant_user_id,kind,description,status,approved_amount_minor,currency)
         values($1,$2,$3,'Second box did not arrive as sent','approved',5000,'NGN') returning id`,
        [shipmentId, userId, kind],
      )
    ).id;
  const refund = (amount: number, claimId: string | null) =>
    db.query(
      `insert into public.refunds(payment_id,claim_id,reference,amount_minor,currency,reason,requested_by,status)
       values($1,$2,'JMSREF-' || gen_random_uuid(),$3,'NGN','Audit check',$4,'processing')`,
      [paymentId, claimId, amount, userId],
    );
  const payToWallet = async (claimId: string) => {
    const wallet = (await one<{ id: string }>("select public.ensure_wallet_account($1,null,'NGN') as id", [userId])).id;
    const expense = (await one<{ id: string }>("select public.system_ledger_account('claims_expense','NGN') as id")).id;
    return db.query("select public.post_wallet_transfer($1,'claim_payout',$2,$3,5000)", [`claim:${claimId}`, expense, wallet]);
  };

  it("refuses refunds that add up to more than the payment", async () => {
    await expect(refund(250000, null)).rejects.toThrow(/exceed the payment/);
  });

  it("pays a claim once: a refund in progress blocks the wallet payout", async () => {
    const claim = await approvedClaim("damaged");
    await refund(5000, claim);
    await expect(refund(5000, claim)).rejects.toThrow(/refunds_one_live_claim/);
    await expect(payToWallet(claim)).rejects.toThrow(/already has a refund/);
  });

  it("pays a claim once: a wallet payout blocks a refund", async () => {
    const claim = await approvedClaim("lost");
    await payToWallet(claim);
    await expect(refund(5000, claim)).rejects.toThrow(/already paid to the wallet/);
  });
});
