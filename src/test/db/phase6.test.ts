import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { createTestDb, createUser, asUser, errorOf, rows, type Db } from "./harness";

let db: Db;
let rider = "";
let pending = "";
let sender = "";
let partnerAdmin = "";
let partnerStaff = "";
let partnerOrg = "";
let riderJob = "";
let partnerJob = "";
let pickupShipment = "";

beforeAll(async () => {
  db = await createTestDb();
  sender = await createUser(db, { email: "phase6-sender@example.com" });
  rider = await createUser(db, { email: "phase6-rider@example.com" });
  pending = await createUser(db, { email: "phase6-pending@example.com" });
  partnerAdmin = await createUser(db, { email: "phase6-partner-admin@example.com" });
  partnerStaff = await createUser(db, { email: "phase6-partner-staff@example.com" });
  await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ role: "service_role" })]);
  await db.query(
    "insert into public.rider_applications(user_id,status,payout_verified_at) values($1,'approved',now()),($2,'submitted',null)",
    [rider, pending],
  );
  const org = await db.query<{ id: string }>(
    "insert into public.organizations(kind,name,country_code,status) values('partner','Phase 6 Fleet','NG','approved') returning id",
  );
  partnerOrg = org.rows[0]!.id;
  await db.query(
    "insert into public.organization_members(organization_id,user_id,role) values($1,$2,'partner_admin'),($1,$3,'partner_staff')",
    [partnerOrg, partnerAdmin, partnerStaff],
  );
  const shipment = await db.query<{ id: string }>(
    "insert into public.shipments(tracking_id,sender_user_id,origin_city_id,destination_city_id) values('JMS-NG-NG-900001',$1,'calabar','lagos') returning id",
    [sender],
  );
  const pickup = await db.query<{ id: string }>(
    "insert into public.shipments(tracking_id,sender_user_id,origin_city_id,destination_city_id) values('JMS-NG-NG-900002',$1,'calabar','lagos') returning id",
    [sender],
  );
  pickupShipment = pickup.rows[0]!.id;
  const r = await db.query<{ id: string }>(
    "insert into public.delivery_jobs(shipment_id,kind,rider_id,status,offer_expires_at) values($1,'delivery',$2,'assigned',now()+interval '10 minutes') returning id",
    [shipment.rows[0]!.id, rider],
  );
  riderJob = r.rows[0]!.id;
  const p = await db.query<{ id: string }>(
    "insert into public.delivery_jobs(shipment_id,kind,partner_org_id,status) values($1,'line_haul',$2,'assigned') returning id",
    [shipment.rows[0]!.id, partnerOrg],
  );
  partnerJob = p.rows[0]!.id;
  await db.query(
    "insert into public.delivery_jobs(shipment_id,kind,rider_id,status) values($1,'pickup',$2,'in_progress')",
    [pickupShipment, rider],
  );
  await db.query(
    "insert into public.partner_earnings(job_id,rider_id,amount_minor,currency) values($1,$2,5000,'NGN')",
    [riderJob, rider],
  );
}, 90_000);
afterAll(async () => {
  await db?.close();
});

describe("Phase 6 job and payout rules", () => {
  it("queues a private alert for the assigned rider and partner members", async () => {
    const results = await db.query<{ count: string }>("select count(*)::text as count from public.job_push_outbox");
    expect(Number(results.rows[0]!.count)).toBe(3);
  });
  it("lets only the approved assigned rider accept an offer", async () => {
    const state = await asUser(db, rider, async (tx) =>
      rows<{ status: string }>(tx, "select public.respond_delivery_job($1,true) as status", [riderJob]),
    );
    expect(state[0]!.status).toBe("in_progress");
    const denied = await asUser(db, pending, async (tx) =>
      errorOf(tx, "select public.respond_delivery_job($1,true)", [riderJob]),
    );
    expect(denied).toMatch(/Approved rider required/);
  });
  it("reserves payouts and blocks requests above the earned balance", async () => {
    await asUser(db, rider, async (tx) => {
      expect(await errorOf(tx, "select public.request_partner_payout($1,null,4000,'NGN')", [rider])).toBeNull();
      expect(await errorOf(tx, "select public.request_partner_payout($1,null,2000,'NGN')", [rider])).toMatch(
        /Insufficient earned balance/,
      );
    });
  });
  it("allows only a partner admin to accept company contracts", async () => {
    const denied = await asUser(db, partnerStaff, async (tx) =>
      errorOf(tx, "select public.respond_partner_job($1,true)", [partnerJob]),
    );
    expect(denied).toMatch(/unavailable/);
    const accepted = await asUser(db, partnerAdmin, async (tx) =>
      rows<{ status: string }>(tx, "select public.respond_partner_job($1,true) as status", [partnerJob]),
    );
    expect(accepted[0]!.status).toBe("in_progress");
  });
  it("reuses one tracking event for a repeated offline action ID", async () => {
    const actionId = "56bef41e-7da2-44c4-8654-8e27d1f309b2";
    await asUser(db, rider, async (tx) => {
      const query =
        "select public.append_tracking_event_offline($1,$2,'collected',null,null,'Pickup scan',null,null,null,null) as id";
      const first = await rows<{ id: string }>(tx, query, [actionId, pickupShipment]);
      const second = await rows<{ id: string }>(tx, query, [actionId, pickupShipment]);
      expect(second[0]!.id).toBe(first[0]!.id);
      const count = await rows<{ n: string }>(
        tx,
        "select count(*)::text as n from public.tracking_events where shipment_id=$1 and status='collected'",
        [pickupShipment],
      );
      expect(Number(count[0]!.n)).toBe(1);
    });
  });
  it("releases a partner commission only after inbound manifest receipt", async () => {
    await db.query(
      "update public.delivery_jobs set status='in_progress',commission_minor=1200,commission_currency='NGN' where id=$1",
      [partnerJob],
    );
    const manifest = await db.query<{ id: string }>(
      "insert into public.manifests(code,origin_office_id,destination_city_id,partner_org_id,created_by) values('MAN-PHASE6','calabar-head-office','lagos',$1,$2) returning id",
      [partnerOrg, sender],
    );
    const shipment = await db.query<{ shipment_id: string }>(
      "select shipment_id from public.delivery_jobs where id=$1",
      [partnerJob],
    );
    await db.query("insert into public.manifest_shipments(manifest_id,shipment_id) values($1,$2)", [
      manifest.rows[0]!.id,
      shipment.rows[0]!.shipment_id,
    ]);
    const before = await db.query("select id from public.partner_earnings where job_id=$1", [partnerJob]);
    expect(before.rows).toHaveLength(0);
    await db.query("update public.manifests set status='dispatched' where id=$1", [manifest.rows[0]!.id]);
    await db.query("update public.manifests set status='received' where id=$1", [manifest.rows[0]!.id]);
    const after = await db.query<{ amount_minor: string }>(
      "select amount_minor from public.partner_earnings where job_id=$1",
      [partnerJob],
    );
    expect(Number(after.rows[0]!.amount_minor)).toBe(1200);
  });
  it("accepts verified delivery photo proof without a receiver code", async () => {
    const shipment = await db.query<{ id: string }>(
      "insert into public.shipments(tracking_id,sender_user_id,origin_city_id,destination_city_id) values('JMS-NG-NG-900003',$1,'calabar','lagos') returning id",
      [sender],
    );
    const id = shipment.rows[0]!.id;
    await db.query(
      "insert into public.delivery_jobs(shipment_id,kind,rider_id,status) values($1,'delivery',$2,'in_progress')",
      [id, rider],
    );
    const photo = `${id}/${rider}/photo-phase6.jpg`;
    await db.query("insert into storage.objects(bucket_id,name,owner) values('shipment-media',$1,$2)", [photo, rider]);
    const method = await asUser(db, rider, async (tx) => {
      expect(await errorOf(tx, "select public.append_tracking_event($1,'out_for_delivery')", [id])).toBeNull();
      expect(
        await errorOf(tx, "select public.append_tracking_event($1,'delivered',null,null,null,null,null,$2,null)", [
          id,
          photo,
        ]),
      ).toBeNull();
      return rows<{ verification_method: string }>(
        tx,
        "select verification_method from public.proof_of_delivery where shipment_id=$1",
        [id],
      );
    });
    expect(method[0]!.verification_method).toBe("photo");
  });
});
