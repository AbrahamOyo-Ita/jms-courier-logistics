// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asAnon, asUser, createTestDb, createUser, errorOf, rows, type Db } from "./harness";

/**
 * Passenger transport rules on the real migrations (CLAUDE.md §A9): the activation gate,
 * seat holds without double booking, idempotent wallet payment, the trip state machine,
 * cancellations and refunds, completion earnings, ratings, cases and settlements.
 */
let db: Db;
let manager: string;
let finance: string;
let finance2: string;
let customer: string;
let other: string;
let opAdmin: string;
let driverUser: string;
let operator: string;
let vehicle: string;
let driver: string;
let route: string;
let trip: string;
let policy: string;

const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0]!;
const service = () =>
  db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ role: "service_role" })]);
const err = async (sql: string, params: unknown[] = []) => {
  try {
    await db.query(sql, params);
    return null;
  } catch (e) {
    return (e as Error).message;
  }
};
const balance = async (user: string) =>
  Number(
    (
      await one<{ b: string }>(
        `select coalesce(sum(e.amount_minor),0) as b from public.ledger_entries e
         where e.account_id = private.wallet_ledger_account($1,null,'NGN','balance')`,
        [user],
      )
    ).b,
  );
const fund = (user: string, amount: number, ref: string) =>
  db.query(
    "select private.post_journal($1,'test_topup',public.system_ledger_account('adjustments','NGN'),private.wallet_ledger_account($2,null,'NGN','balance'),$3)",
    [ref, user, amount],
  );
const passengers = (seats: string[]) =>
  JSON.stringify(
    seats.map((seat, i) => ({
      seat,
      name: `Passenger ${i + 1}`,
      type: "adult",
      emergencyName: "Next Of Kin",
      emergencyPhone: "+2348011111111",
    })),
  );
async function acceptDoc(subjectType: string, subject: string, kind: string) {
  await db.query(
    `insert into public.transport_documents(subject_type,subject_id,kind,storage_path,content_type,size_bytes,expires_on,status,uploaded_by)
     values($1,$2::uuid,$3,$2::text||'/'||gen_random_uuid()||'.pdf','application/pdf',100,current_date+365,'accepted',$4)`,
    [subjectType, subject, kind, manager],
  );
}

beforeAll(async () => {
  db = await createTestDb();
  manager = await createUser(db, { email: "transport@example.com" });
  finance = await createUser(db, { email: "finance@example.com" });
  finance2 = await createUser(db, { email: "finance2@example.com" });
  customer = await createUser(db, { email: "rider@example.com" });
  other = await createUser(db, { email: "other@example.com" });
  opAdmin = await createUser(db, { email: "operator@example.com" });
  driverUser = await createUser(db, { email: "driver@example.com" });
  await service();
  await db.query(
    "insert into public.user_roles(user_id,role) values($1,'transport_manager'),($2,'finance_officer'),($3,'finance_officer')",
    [manager, finance, finance2],
  );
  operator = (
    await one<{ id: string }>(
      "insert into public.organizations(kind,name,country_code,status) values('transport_operator','Test Motors','NG','submitted') returning id",
    )
  ).id;
  await db.query(
    "insert into public.organization_members(organization_id,user_id,role) values($1,$2,'transport_partner_admin')",
    [operator, opAdmin],
  );
  await db.query("insert into public.transport_operators(organization_id,modes) values($1,'{road}')", [operator]);
  for (const kind of ["operating_licence", "insurance_certificate", "cac_certificate", "operator_agreement"])
    await acceptDoc("operator", operator, kind);
  // Client decision §5: policies are configured, never coded. Refunds need finance approval.
  policy = (
    await one<{ id: string }>(
      `insert into public.transport_cancellation_policies(name,mode,country_code,tiers,refund_approval,is_default)
       values('Road standard','road','NG','[{"min_hours":24,"fee_bps":1000},{"min_hours":2,"fee_bps":5000}]','manual',true) returning id`,
    )
  ).id;
  const layout = (await one<{ id: string }>("select id from public.seat_layouts where name like 'Minibus%'")).id;
  vehicle = (
    await one<{ id: string }>(
      "insert into public.vehicles(operator_id,mode,kind,make_model,registration,seat_layout_id,status) values($1,'road','minibus','Test bus','ABC-123XY',$2,'approved') returning id",
      [operator, layout],
    )
  ).id;
  for (const kind of ["vehicle_registration", "roadworthiness", "insurance_certificate"])
    await acceptDoc("vehicle", vehicle, kind);
  driver = (
    await one<{ id: string }>(
      `insert into public.transport_drivers(user_id,operator_id,full_name,phone,licence_number,licence_expires_on,emergency_contact_name,emergency_contact_phone,status)
       values($1,$2,'Test Driver','+2348022222222','LIC-001',current_date+400,'Kin','+2348033333333','approved') returning id`,
      [driverUser, operator],
    )
  ).id;
  for (const kind of ["drivers_licence", "id_card"]) await acceptDoc("driver", driver, kind);
  const t1 = (
    await one<{ id: string }>(
      "insert into public.terminals(mode,name,city_id,address,lat,lng) values('road','Calabar Park','calabar','1 Park Road',4.97,8.34) returning id",
    )
  ).id;
  const t2 = (
    await one<{ id: string }>(
      "insert into public.terminals(mode,name,city_id,address,lat,lng) values('road','Lagos Park','lagos','2 Park Road',6.52,3.37) returning id",
    )
  ).id;
  route = (
    await one<{ id: string }>(
      "insert into public.transport_routes(service_id,origin_terminal_id,destination_terminal_id,duration_minutes) values('road_ng',$1,$2,600) returning id",
      [t1, t2],
    )
  ).id;
  await db.query(
    `insert into public.fare_rules(route_id,operator_id,currency,adult_fare_minor,child_fare_bps,free_luggage_kg,excess_luggage_per_kg_minor,max_luggage_kg_per_passenger,is_placeholder)
     values($1,$2,'NGN',2000000,5000,20,50000,40,false)`,
    [route, operator],
  );
}, 90_000);
afterAll(async () => {
  await db?.close();
});

describe("activation gate", () => {
  it("keeps routes closed until their service is live", async () => {
    expect(await err("update public.transport_routes set is_active=true where id=$1", [route])).toMatch(/must be live/);
  });

  it("refuses to schedule while the service is not active", async () => {
    expect(
      await err("select public.create_trip($1,$2,$3,now()+interval '2 days',$4)", [route, vehicle, driver, manager]),
    ).toMatch(/not active/);
  });

  it("refuses to activate with placeholder or unsigned checklist items", async () => {
    expect(
      (
        await one<{ s: string }>("select public.set_transport_service_status('road_ng','active',$1,null) as s", [
          manager,
        ])
      ).s,
    ).toBe("checklist_incomplete");
    const item = (
      await one<{ id: string }>("select id from public.transport_compliance_items where service_id='road_ng' limit 1")
    ).id;
    expect(await err("select public.sign_off_compliance_item($1,$2,'Permit seen')", [item, manager])).toMatch(
      /placeholder/,
    );
  });

  it("activates once every item is confirmed and signed off, and only by a mode manager", async () => {
    await db.query("update public.transport_compliance_items set is_placeholder=false where service_id='road_ng'");
    const items = (
      await db.query<{ id: string }>("select id from public.transport_compliance_items where service_id='road_ng'")
    ).rows;
    expect(await err("select public.sign_off_compliance_item($1,$2,'Seen')", [items[0]!.id, customer])).toMatch(
      /Not allowed/,
    );
    for (const i of items)
      await db.query("select public.sign_off_compliance_item($1,$2,'Evidence on file')", [i.id, manager]);
    expect(
      (
        await one<{ s: string }>("select public.set_transport_service_status('road_ng','active',$1,null) as s", [
          manager,
        ])
      ).s,
    ).toBe("active");
  });

  it("refuses an operator without an active agreement (a confirmed partnership)", async () => {
    await db.query("update public.transport_routes set is_active=true where id=$1", [route]);
    await db.query("update public.organizations set status='approved', reviewed_by=$2 where id=$1", [
      operator,
      manager,
    ]);
    expect((await one<{ ok: boolean }>("select public.operator_eligible($1,'road') as ok", [operator])).ok).toBe(false);
    // Commission is negotiated per operator (§7), not coded.
    await db.query(
      "insert into public.operator_agreements(operator_id,mode,commission_bps,status,confirmed_by) values($1,'road',1000,'active',$2)",
      [operator, manager],
    );
    expect((await one<{ ok: boolean }>("select public.operator_eligible($1,'road') as ok", [operator])).ok).toBe(true);
    await db.query("update public.organizations set status='submitted' where id=$1", [operator]);
  });

  it("refuses an unapproved operator, then schedules once approved", async () => {
    expect(
      await err("select public.create_trip($1,$2,$3,now()+interval '2 days',$4)", [route, vehicle, driver, manager]),
    ).toMatch(/not approved/);
    await db.query("update public.organizations set status='approved', reviewed_by=$2 where id=$1", [
      operator,
      manager,
    ]);
    trip = (
      await one<{ id: string }>("select public.create_trip($1,$2,$3,now()+interval '2 days',$4) as id", [
        route,
        vehicle,
        driver,
        opAdmin,
      ])
    ).id;
    expect(
      Number((await one<{ n: string }>("select count(*) as n from public.trip_seats where trip_id=$1", [trip])).n),
    ).toBe(14);
    const claims = await one<{ m: { roles: string[]; approvals: Record<string, string> } }>(
      "select raw_app_meta_data as m from auth.users where id=$1",
      [opAdmin],
    );
    expect(claims.m.roles).toContain("transport_partner_admin");
    expect(claims.m.approvals.operator).toBe("approved");
  });

  it("refuses a driver whose licence has expired, and a double-booked vehicle", async () => {
    expect(
      await err("select public.create_trip($1,$2,$3,now()+interval '2 days 1 hour',$4)", [
        route,
        vehicle,
        driver,
        opAdmin,
      ]),
    ).toMatch(/already has a trip/);
    await db.query("update public.transport_drivers set licence_expires_on=current_date-1 where id=$1", [driver]);
    expect(
      await err("select public.create_trip($1,$2,$3,now()+interval '5 days',$4)", [route, vehicle, driver, opAdmin]),
    ).toMatch(/Driver is not approved/);
    await db.query("update public.transport_drivers set licence_expires_on=current_date+400 where id=$1", [driver]);
  });

  it("expires documents in the nightly sweep, which makes the vehicle ineligible", async () => {
    const doc = await one<{ id: string }>(
      "select id from public.transport_documents where subject_id=$1 and kind='roadworthiness'",
      [vehicle],
    );
    await db.query("update public.transport_documents set expires_on=current_date-1 where id=$1", [doc.id]);
    const swept = (await db.query<{ state: string }>("select * from public.transport_document_expiry_sweep()")).rows;
    expect(swept.some((r) => r.state === "expired")).toBe(true);
    expect((await one<{ ok: boolean }>("select public.vehicle_eligible($1) as ok", [vehicle])).ok).toBe(false);
    await db.query("update public.transport_documents set status='accepted', expires_on=current_date+365 where id=$1", [
      doc.id,
    ]);
    expect((await one<{ ok: boolean }>("select public.vehicle_eligible($1) as ok", [vehicle])).ok).toBe(true);
  });
});

describe("seat holds and booking", () => {
  let hold: string;
  let booking: string;

  it("never lets two buyers hold the same seat", async () => {
    hold = (await one<{ id: string }>("select public.hold_seats($1,$2,'{1A,1B}') as id", [trip, customer])).id;
    expect(await err("select public.hold_seats($1,$2,'{1B,1C}')", [trip, other])).toMatch(/seat_unavailable/);
    const otherHold = (await one<{ id: string }>("select public.hold_seats($1,$2,'{1C}') as id", [trip, other])).id;
    expect(otherHold).toBeTruthy();
  });

  it("prices fares and excess luggage", async () => {
    const price = (
      await one<{ p: { fare_minor: number; luggage_fee_minor: number; total_minor: number } }>(
        "select public.price_seat_hold($1,$2::jsonb,45500) as p",
        [hold, passengers(["1A", "1B"])],
      )
    ).p;
    expect(price.fare_minor).toBe(4_000_000);
    // 45.5 kg against 40 kg free: 6 kg excess at ₦500.
    expect(price.luggage_fee_minor).toBe(300_000);
    expect(price.total_minor).toBe(4_300_000);
  });

  it("refuses payment when the wallet is short, without selling seats", async () => {
    const r = (
      await one<{ r: { status: string; shortfall_minor: number } }>(
        "select public.confirm_transport_booking($1,$2,$3::jsonb,45500,2,'key-short-0001') as r",
        [hold, customer, passengers(["1A", "1B"])],
      )
    ).r;
    expect(r.status).toBe("insufficient_funds");
    expect(r.shortfall_minor).toBe(4_300_000);
    expect(
      (await one<{ state: string }>("select state from public.trip_seats where trip_id=$1 and label='1A'", [trip]))
        .state,
    ).toBe("held");
  });

  it("confirms once from the wallet, idempotently", async () => {
    await fund(customer, 5_000_000, "topup-1");
    const first = (
      await one<{ r: { status: string; booking_id: string } }>(
        "select public.confirm_transport_booking($1,$2,$3::jsonb,45500,2,'key-book-0001') as r",
        [hold, customer, passengers(["1A", "1B"])],
      )
    ).r;
    expect(first.status).toBe("confirmed");
    booking = first.booking_id;
    const again = (
      await one<{ r: { status: string; booking_id: string } }>(
        "select public.confirm_transport_booking($1,$2,$3::jsonb,45500,2,'key-book-0001') as r",
        [hold, customer, passengers(["1A", "1B"])],
      )
    ).r;
    expect(again).toEqual({ status: "already_confirmed", booking_id: booking });
    expect(await balance(customer)).toBe(700_000);
    const b = await one<{ reference: string }>("select reference from public.transport_bookings where id=$1", [
      booking,
    ]);
    expect(b.reference).toMatch(/^JMT-RD-NG-\d{6}$/);
    const seats = await db.query<{ state: string }>(
      "select state from public.trip_seats where trip_id=$1 and label in ('1A','1B')",
      [trip],
    );
    expect(seats.rows.every((s) => s.state === "sold")).toBe(true);
    const notice = await one<{ n: string }>(
      "select count(*) as n from public.transport_notices where user_id=$1 and kind='booking_confirmed'",
      [customer],
    );
    expect(Number(notice.n)).toBe(1);
  });

  it("blocks a sold seat even if a stale hold is replayed", async () => {
    expect(await err("select public.hold_seats($1,$2,'{1A}')", [trip, other])).toMatch(/seat_unavailable/);
    expect(
      await err(
        `insert into public.tickets(reference,booking_id,trip_id,seat_label,passenger_type,passenger_name,emergency_contact_name,emergency_contact_phone,fare_minor)
         values('X-1',$1,$2,'1A','adult','Dup','Kin','+2348011111111',1)`,
        [booking, trip],
      ),
    ).toMatch(/duplicate key/);
  });

  it("hides the manifest from other customers but shows it to the driver", async () => {
    expect(
      await asUser(db, other, (tx) => rows(tx, "select id from public.tickets where trip_id=$1", [trip])),
    ).toHaveLength(0);
    expect(
      await asUser(db, driverUser, (tx) => rows(tx, "select id from public.tickets where trip_id=$1", [trip])),
    ).toHaveLength(2);
    expect(
      await asUser(db, customer, (tx) => rows(tx, "select id from public.tickets where trip_id=$1", [trip])),
    ).toHaveLength(2);
    expect(await asAnon(db, (tx) => rows(tx, "select id from public.trips where id=$1", [trip]))).toHaveLength(1);
    expect(
      await asUser(db, customer, (tx) => errorOf(tx, "update public.trips set status='completed' where id=$1", [trip])),
    ).toMatch(/permission denied/);
  });

  it("charges the policy fee on a customer cancellation and refunds the rest", async () => {
    const ticket = await one<{ id: string }>("select id from public.tickets where booking_id=$1 and seat_label='1B'", [
      booking,
    ]);
    // Two days out: the 24-hour tier (10%) applies.
    const r = (
      await one<{ r: { status: string; refund_minor: number; fee_minor: number } }>(
        "select public.cancel_ticket($1,$2,'Change of plans') as r",
        [ticket.id, customer],
      )
    ).r;
    expect(r).toEqual({ status: "cancelled", refund_minor: 1_800_000, fee_minor: 200_000, refund_approval: "manual" });
    // §5: the refund waits for finance approval before reaching the wallet.
    expect(await balance(customer)).toBe(700_000);
    const refund = await one<{ id: string; status: string; amount_minor: string }>(
      "select id,status,amount_minor from public.transport_refunds where ticket_id=$1",
      [ticket.id],
    );
    expect([refund.status, Number(refund.amount_minor)]).toEqual(["pending", 1_800_000]);
    expect(await err("select public.decide_transport_refund($1,'approved',$2)", [refund.id, manager])).toMatch(
      /Not allowed/,
    );
    await db.query("select public.decide_transport_refund($1,'approved',$2,'Reconciled')", [refund.id, finance]);
    expect(await balance(customer)).toBe(2_500_000);
    expect(await err("select public.decide_transport_refund($1,'approved',$2)", [refund.id, finance])).toMatch(
      /already decided/,
    );
    expect(
      (await one<{ state: string }>("select state from public.trip_seats where trip_id=$1 and label='1B'", [trip]))
        .state,
    ).toBe("available");
    expect(await err("select public.cancel_ticket($1,$2,'x')", [ticket.id, other])).toBeNull();
  });
});

describe("trip lifecycle, completion and money", () => {
  it("rejects illegal moves and people who don't run the trip", async () => {
    expect(await err("select public.record_trip_event($1,'departed',$2,'driver')", [trip, driverUser])).toMatch(
      /cannot move/,
    );
    expect(await err("select public.record_trip_event($1,'boarding',$2,'driver')", [trip, other])).toMatch(
      /Not allowed/,
    );
    expect(await err("select public.record_trip_event($1,'delayed',$2,'driver')", [trip, driverUser])).toMatch(
      /delay in minutes/,
    );
  });

  it("boards by scan, records a delay, and notifies passengers once per milestone", async () => {
    await db.query("select public.record_trip_event($1,'boarding',$2,'driver')", [trip, driverUser]);
    const ref = (
      await one<{ reference: string }>("select reference from public.tickets where trip_id=$1 and status='valid'", [
        trip,
      ])
    ).reference;
    expect(
      (
        await one<{ r: { result: string } }>("select public.board_ticket($1,$2,$3) as r", [
          trip,
          ref.toLowerCase(),
          driverUser,
        ])
      ).r.result,
    ).toBe("boarded");
    expect(
      (await one<{ r: { result: string } }>("select public.board_ticket($1,$2,$3) as r", [trip, ref, driverUser])).r
        .result,
    ).toBe("already_boarded");
    await db.query("select public.record_trip_event($1,'delayed',$2,'driver','Heavy traffic at the toll gate',30)", [
      trip,
      driverUser,
    ]);
    const t = await one<{ status: string; is_delayed: boolean }>(
      "select status,is_delayed from public.trips where id=$1",
      [trip],
    );
    expect(t).toEqual({ status: "boarding", is_delayed: true });
    for (const s of ["boarding_completed", "departed", "in_transit", "arrived"])
      await db.query("select public.record_trip_event($1,$2,$3,'driver')", [trip, s, driverUser]);
    const kinds = (
      await db.query<{ kind: string }>(
        "select kind from public.transport_notices where user_id=$1 order by created_at",
        [customer],
      )
    ).rows.map((r) => r.kind);
    expect(kinds).toEqual(expect.arrayContaining(["boarding", "trip_delayed", "departed", "in_transit", "arrived"]));
    expect(await err("update public.trip_events set note='edited' where trip_id=$1", [trip])).toMatch(
      /append|not allowed|immutable/i,
    );
  });

  it("on completion splits the held fare into operator earnings and JMS commission", async () => {
    await db.query("select public.record_trip_event($1,'completed',$2,'operator')", [trip, opAdmin]);
    const e = await one<{ gross_minor: string; commission_minor: string; net_minor: string }>(
      "select gross_minor,commission_minor,net_minor from public.transport_earnings where trip_id=$1",
      [trip],
    );
    // 4.3m paid − 1.8m refunded − 0.2m fee = 2.3m earned; 10% commission.
    expect([Number(e.gross_minor), Number(e.commission_minor), Number(e.net_minor)]).toEqual([
      2_300_000, 230_000, 2_070_000,
    ]);
    const held = await one<{ b: string }>(
      "select coalesce(sum(amount_minor),0) as b from public.ledger_entries where account_id=public.system_ledger_account('transport_fares_held','NGN')",
    );
    expect(Number(held.b)).toBe(0);
    const rev = (
      await db.query<{ line: string; amount_minor: string }>(
        "select * from public.department_revenue(now()-interval '1 day', now()+interval '1 day') where department='transport'",
      )
    ).rows;
    expect(Object.fromEntries(rev.map((r) => [r.line, Number(r.amount_minor)]))).toEqual({
      commission: 230_000,
      cancellation_fees: 200_000,
    });
    expect(
      Number(
        (await one<{ n: string }>("select count(*) as n from public.transport_notices where kind='rating_request'")).n,
      ),
    ).toBe(1);
  });

  it("takes one rating per booking from passengers who travelled", async () => {
    const booking = (
      await one<{ id: string }>("select id from public.transport_bookings where trip_id=$1 and user_id=$2", [
        trip,
        customer,
      ])
    ).id;
    const scores = JSON.stringify({
      professionalism: 5,
      punctuality: 3,
      safety: 5,
      cleanliness: 4,
      service: 4,
      overall: 4,
    });
    expect(
      (
        await one<{ r: string }>("select public.submit_trip_rating($1,$2,$3::jsonb,'Good trip') as r", [
          booking,
          customer,
          scores,
        ])
      ).r,
    ).toBe("created");
    expect(
      (
        await one<{ r: string }>("select public.submit_trip_rating($1,$2,$3::jsonb,'Updated') as r", [
          booking,
          customer,
          scores,
        ])
      ).r,
    ).toBe("updated");
    expect(await err("select public.submit_trip_rating($1,$2,$3::jsonb,'x')", [booking, other, scores])).toMatch(
      /not found/,
    );
  });

  it("settles with two finance officers and moves the payable to clearing", async () => {
    expect(await err("select public.create_operator_settlement($1,'NGN',$2)", [operator, manager])).toMatch(
      /Not allowed/,
    );
    const s = (
      await one<{ id: string }>("select public.create_operator_settlement($1,'NGN',$2) as id", [operator, finance])
    ).id;
    expect(await err("select public.advance_operator_settlement($1,'approved',$2)", [s, finance])).toMatch(
      /Another finance officer/,
    );
    await db.query("select public.advance_operator_settlement($1,'approved',$2)", [s, finance2]);
    await db.query("select public.advance_operator_settlement($1,'paid',$2,'NIP-0001234')", [s, finance]);
    const payable = await one<{ b: string }>(
      "select coalesce(sum(amount_minor),0) as b from public.ledger_entries where account_id=private.wallet_ledger_account(null,$1,'NGN','transport_payable')",
      [operator],
    );
    expect(Number(payable.b)).toBe(0);
    expect(
      (
        await one<{ id: string | null }>("select public.create_operator_settlement($1,'NGN',$2) as id", [
          operator,
          finance,
        ])
      ).id,
    ).toBeNull();
  });
});

describe("cancellation by the operator and investigations", () => {
  it("refunds every passenger in full when a trip is cancelled", async () => {
    const t2 = (
      await one<{ id: string }>("select public.create_trip($1,$2,$3,now()+interval '4 days',$4) as id", [
        route,
        vehicle,
        driver,
        opAdmin,
      ])
    ).id;
    const h = (await one<{ id: string }>("select public.hold_seats($1,$2,'{2A}') as id", [t2, other])).id;
    await fund(other, 2_000_000, "topup-2");
    await db.query("select public.confirm_transport_booking($1,$2,$3::jsonb,0,0,'key-book-0002')", [
      h,
      other,
      passengers(["2A"]),
    ]);
    expect(await balance(other)).toBe(0);
    expect(await err("select public.record_trip_event($1,'cancelled',$2,'operator')", [t2, opAdmin])).toMatch(/reason/);
    await db.query("select public.record_trip_event($1,'cancelled',$2,'operator','Vehicle breakdown')", [t2, opAdmin]);
    expect(await balance(other)).toBe(0);
    const pending = (
      await db.query<{ id: string; source: string }>(
        "select r.id,r.source from public.transport_refunds r join public.transport_bookings b on b.id=r.booking_id where b.trip_id=$1 and r.status='pending'",
        [t2],
      )
    ).rows;
    expect(pending.map((p) => p.source)).toEqual(["operator"]);
    await db.query("select public.decide_transport_refund($1,'approved',$2)", [pending[0]!.id, finance2]);
    expect(await balance(other)).toBe(2_000_000);
    expect(await err("select public.hold_seats($1,$2,'{3A}')", [t2, customer])).toMatch(/no longer open/);
  });

  it("suspends a driver through a case outcome, which blocks new trips", async () => {
    const c = (
      await one<{ id: string }>(
        "insert into public.transport_cases(kind,category,severity,user_id,trip_id,driver_id,operator_id,mode,description) values('safety_incident','reckless_driving','urgent',$1,$2,$3,$4,'road','Driver was speeding on the expressway') returning id",
        [customer, trip, driver, operator],
      )
    ).id;
    expect(await err("select public.advance_transport_case($1,'resolved',$2,'x','warning')", [c, manager])).toMatch(
      /cannot move/,
    );
    await db.query("select public.advance_transport_case($1,'investigating',$2,'Reviewing GPS log')", [c, manager]);
    await db.query(
      "select public.advance_transport_case($1,'resolved',$2,'Speeding confirmed from GPS','suspension')",
      [c, manager],
    );
    expect(
      (await one<{ status: string }>("select status from public.transport_drivers where id=$1", [driver])).status,
    ).toBe("suspended");
    expect(
      await err("select public.create_trip($1,$2,$3,now()+interval '6 days',$4)", [route, vehicle, driver, opAdmin]),
    ).toMatch(/Driver is not approved/);
    expect(
      await asUser(db, customer, (tx) => rows(tx, "select id from public.transport_case_events where case_id=$1", [c])),
    ).toHaveLength(1);
  });
});

describe("client decisions (15 Dec 2026)", () => {
  let t3: string;
  const confirm = async (hold: string, user: string, seats: string[], grams: number, key: string) =>
    (
      await one<{ r: { status: string; booking_id?: string; reason?: string } }>(
        "select public.confirm_transport_booking($1,$2,$3::jsonb,$4,1,$5) as r",
        [hold, user, passengers(seats), grams, key],
      )
    ).r;

  beforeAll(async () => {
    await db.query("update public.transport_drivers set status='approved' where id=$1", [driver]);
    t3 = (
      await one<{ id: string }>("select public.create_trip($1,$2,$3,now()+interval '8 days',$4) as id", [
        route,
        vehicle,
        driver,
        manager,
      ])
    ).id;
  });

  it("adds configured service charges as their own revenue line", async () => {
    await db.query(
      "insert into public.transport_service_charges(label,mode,currency,flat_minor,per,refundable) values('Booking fee','road','NGN',50000,'passenger',false)",
    );
    const hold = (await one<{ id: string }>("select public.hold_seats($1,$2,'{4A}') as id", [t3, customer])).id;
    const price = (
      await one<{ p: { service_charge_minor: number; total_minor: number } }>(
        "select public.price_seat_hold($1,$2::jsonb,0) as p",
        [hold, passengers(["4A"])],
      )
    ).p;
    expect([price.service_charge_minor, price.total_minor]).toEqual([50_000, 2_050_000]);
    await fund(customer, 2_050_000, "topup-3");
    const before = await balance(customer);
    expect((await confirm(hold, customer, ["4A"], 0, "key-book-0003")).status).toBe("confirmed");
    expect(before - (await balance(customer))).toBe(2_050_000);
    const rev = (
      await db.query<{ line: string; amount_minor: string }>(
        "select * from public.department_revenue(now()-interval '1 day', now()+interval '1 day') where line='service_charges'",
      )
    ).rows;
    expect(Number(rev[0]!.amount_minor)).toBe(50_000);
  });

  it("refuses luggage above the passenger ceiling: heavy goods go to cargo booking", async () => {
    const hold = (await one<{ id: string }>("select public.hold_seats($1,$2,'{4B}') as id", [t3, other])).id;
    await fund(other, 5_000_000, "topup-4");
    const r = await confirm(hold, other, ["4B"], 45_000, "key-book-0004");
    expect(r.status).toBe("luggage_over_limit");
    expect((await confirm(hold, other, ["4B"], 40_000, "key-book-0005")).status).toBe("confirmed");
  });

  it("assigns seats where the service has no seat map", async () => {
    const hold = (await one<{ id: string }>("select public.hold_any_seats($1,$2,2) as id", [t3, customer])).id;
    const seats = (await one<{ seats: string[] }>("select seats from public.seat_holds where id=$1", [hold])).seats;
    expect(seats).toHaveLength(2);
    expect(seats).not.toContain("4A");
    expect(await err("select public.hold_any_seats($1,$2,11)", [t3, customer])).toMatch(/between 1 and 10/);
  });

  it("refunds straight to the wallet when the policy allows it", async () => {
    const auto = (
      await one<{ id: string }>(
        `insert into public.transport_cancellation_policies(name,mode,tiers,refund_approval)
         values('Flexible','road','[{"min_hours":0,"fee_bps":0}]','auto') returning id`,
      )
    ).id;
    await db.query("update public.fare_rules set cancellation_policy_id=$1 where route_id=$2", [auto, route]);
    const hold = (await one<{ id: string }>("select public.hold_seats($1,$2,'{5A}') as id", [t3, other])).id;
    const booking = (await confirm(hold, other, ["5A"], 0, "key-book-0006")).booking_id!;
    const before = await balance(other);
    const ticket = await one<{ id: string }>("select id from public.tickets where booking_id=$1", [booking]);
    await db.query("select public.cancel_ticket($1,$2,'Plans changed')", [ticket.id, other]);
    // Fare back automatically; the non-refundable booking fee is kept.
    expect((await balance(other)) - before).toBe(2_000_000);
    const refunds = (
      await db.query<{ status: string }>("select status from public.transport_refunds where booking_id=$1", [booking])
    ).rows;
    expect(refunds.map((r) => r.status)).toEqual(["approved"]);
    await db.query("update public.fare_rules set cancellation_policy_id=null where route_id=$1", [route]);
  });

  it("refuses to sell when no cancellation policy is configured", async () => {
    await db.query("update public.transport_cancellation_policies set is_default=false where id=$1", [policy]);
    const terms = (
      await one<{ t: { bookable: boolean; reason: string } }>("select public.trip_booking_terms($1) as t", [t3])
    ).t;
    expect(terms).toMatchObject({ bookable: false, reason: "no_policy" });
    await db.query("update public.transport_cancellation_policies set is_default=true where id=$1", [policy]);
  });

  it("moves a rejected refund to the retained account for reconciliation", async () => {
    const hold = (await one<{ id: string }>("select public.hold_seats($1,$2,'{5B}') as id", [t3, customer])).id;
    await fund(customer, 2_050_000, "topup-5");
    const booking = (await confirm(hold, customer, ["5B"], 0, "key-book-0007")).booking_id!;
    const ticket = await one<{ id: string }>("select id from public.tickets where booking_id=$1", [booking]);
    await db.query("select public.cancel_ticket($1,$2,'Duplicate booking')", [ticket.id, customer]);
    const rf = await one<{ id: string; amount_minor: string }>(
      "select id,amount_minor from public.transport_refunds where booking_id=$1",
      [booking],
    );
    expect(await err("select public.decide_transport_refund($1,'rejected',$2)", [rf.id, finance])).toMatch(/reason/);
    await db.query("select public.decide_transport_refund($1,'rejected',$2,'Ticket was used on another trip')", [
      rf.id,
      finance,
    ]);
    const retained = await one<{ b: string }>(
      "select coalesce(sum(amount_minor),0) as b from public.ledger_entries where account_id=public.system_ledger_account('transport_refunds_retained','NGN')",
    );
    expect(Number(retained.b)).toBe(Number(rf.amount_minor));
    const pending = await one<{ b: string }>(
      "select coalesce(sum(amount_minor),0) as b from public.ledger_entries where account_id=public.system_ledger_account('transport_refunds_pending','NGN')",
    );
    expect(Number(pending.b)).toBe(0);
  });

  it("prepares statements automatically on the operator's cycle, with the full breakdown", async () => {
    for (const s of ["boarding", "boarding_completed", "departed", "arrived", "completed"])
      await db.query("select public.record_trip_event($1,$2,$3,'operator')", [t3, s, opAdmin]);
    const e = await one<{ customer_paid_minor: string; service_charge_minor: string; gross_minor: string }>(
      "select e.customer_paid_minor,e.service_charge_minor,e.gross_minor from public.transport_earnings e join public.transport_bookings b on b.id=e.booking_id where b.idempotency_key='key-book-0003'",
    );
    expect([Number(e.customer_paid_minor), Number(e.service_charge_minor), Number(e.gross_minor)]).toEqual([
      2_050_000, 50_000, 2_000_000,
    ]);
    expect((await one<{ n: number }>("select public.run_due_settlements() as n")).n).toBe(0);
    await db.query("update public.transport_operators set settlement_cycle='weekly' where organization_id=$1", [
      operator,
    ]);
    await db.query("update public.transport_earnings set created_at=now()-interval '8 days' where trip_id=$1", [t3]);
    await db.query("update public.operator_settlements set created_at=now()-interval '8 days' where operator_id=$1", [
      operator,
    ]);
    expect((await one<{ n: number }>("select public.run_due_settlements() as n")).n).toBe(1);
    const s = await one<{ id: string; created_by: string | null; service_charge_minor: string }>(
      "select id,created_by,service_charge_minor from public.operator_settlements where operator_id=$1 and status='draft'",
      [operator],
    );
    expect(s.created_by).toBeNull();
    expect(Number(s.service_charge_minor)).toBeGreaterThan(0);
    await db.query("select public.advance_operator_settlement($1,'approved',$2)", [s.id, finance]);
  });

  it("sells scheduled flights only through airline or travel partners, without crew, with a flight number", async () => {
    await db.query("update public.transport_compliance_items set is_placeholder=false where service_id='air_ng'");
    for (const i of (
      await db.query<{ id: string }>("select id from public.transport_compliance_items where service_id='air_ng'")
    ).rows)
      await db.query("select public.sign_off_compliance_item($1,$2,'Evidence on file')", [i.id, manager]);
    await db.query("select public.set_transport_service_status('air_ng','active',$1,null)", [manager]);
    const a1 = (
      await one<{ id: string }>(
        "insert into public.terminals(mode,name,city_id,address) values('air','Lagos Airport','lagos','Ikeja') returning id",
      )
    ).id;
    const a2 = (
      await one<{ id: string }>(
        "insert into public.terminals(mode,name,city_id,address) values('air','Calabar Airport','calabar','Airport Road') returning id",
      )
    ).id;
    const airRoute = (
      await one<{ id: string }>(
        "insert into public.transport_routes(service_id,origin_terminal_id,destination_terminal_id,duration_minutes,is_active) values('air_ng',$1,$2,70,true) returning id",
        [a1, a2],
      )
    ).id;
    const airline = (
      await one<{ id: string }>(
        "insert into public.organizations(kind,name,country_code,status) values('transport_operator','Test Air','NG','approved') returning id",
      )
    ).id;
    await db.query(
      "insert into public.transport_operators(organization_id,modes,partner_type) values($1,'{air}','operator')",
      [airline],
    );
    for (const kind of ["operating_licence", "insurance_certificate", "cac_certificate", "operator_agreement"])
      await acceptDoc("operator", airline, kind);
    await db.query(
      "insert into public.operator_agreements(operator_id,mode,commission_bps,status) values($1,'air',500,'active')",
      [airline],
    );
    const layout = (await one<{ id: string }>("select id from public.seat_layouts where mode='air' limit 1")).id;
    const plane = (
      await one<{ id: string }>(
        "insert into public.vehicles(operator_id,mode,kind,make_model,registration,seat_layout_id,status) values($1,'air','aircraft','Boeing 737-800','B738',$2,'approved') returning id",
        [airline, layout],
      )
    ).id;
    expect(
      await err("select public.create_trip($1,$2,null,now()+interval '3 days',$3,'TA101')", [airRoute, plane, manager]),
    ).toMatch(/does not accept operator partners/);
    await db.query("update public.transport_operators set partner_type='airline' where organization_id=$1", [airline]);
    expect(
      await err("select public.create_trip($1,$2,null,now()+interval '3 days',$3)", [airRoute, plane, manager]),
    ).toMatch(/flight number/);
    const flight = (
      await one<{ id: string }>("select public.create_trip($1,$2,null,now()+interval '3 days',$3,'ta101') as id", [
        airRoute,
        plane,
        manager,
      ])
    ).id;
    expect(
      (await one<{ external_ref: string }>("select external_ref from public.trips where id=$1", [flight])).external_ref,
    ).toBe("TA101");
    await db.query(
      "insert into public.fare_rules(route_id,operator_id,seat_class,currency,adult_fare_minor,is_placeholder) values($1,$2,'economy','NGN',9000000,false)",
      [airRoute, airline],
    );
    expect((await one<{ t: { reason: string } }>("select public.trip_booking_terms($1) as t", [flight])).t.reason).toBe(
      "no_policy",
    );
    await db.query(
      `insert into public.transport_cancellation_policies(name,mode,tiers,is_default) values('Airline fare rules','air','[]',true)`,
    );
    const terms = (await one<{ t: Record<string, unknown> }>("select public.trip_booking_terms($1) as t", [flight])).t;
    expect(terms).toMatchObject({
      bookable: true,
      seat_selection: false,
      requires_passenger_id: true,
      commission_bps: 500,
    });
    const hold = (await one<{ id: string }>("select public.hold_any_seats($1,$2,1) as id", [flight, customer])).id;
    await fund(customer, 9_000_000, "topup-6");
    expect((await confirm(hold, customer, ["1A"], 0, "key-book-0008")).status).toBe("passenger_id_required");
  });

  it("scopes requirements to the jurisdiction", async () => {
    await db.query(
      "insert into public.transport_required_documents(subject_type,mode,country_code,kind,label) values('operator','road','GH','gh_permit','Ghana road permit')",
    );
    expect((await one<{ ok: boolean }>("select public.operator_eligible($1,'road') as ok", [operator])).ok).toBe(true);
    await db.query(
      "insert into public.transport_required_documents(subject_type,mode,country_code,kind,label) values('route','road','NG','route_permit','Route permit')",
    );
    expect((await one<{ ok: boolean }>("select public.route_eligible($1) as ok", [route])).ok).toBe(false);
    await acceptDoc("route", route, "route_permit");
    expect((await one<{ ok: boolean }>("select public.route_eligible($1) as ok", [route])).ok).toBe(true);
  });
});
