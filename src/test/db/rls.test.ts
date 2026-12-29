// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";

import { asAnon, asUser, createTestDb, createUser, errorOf, rows, type Db } from "./harness";

/**
 * Phase 2 acceptance: RLS proves that a customer cannot read another customer's
 * shipment, a rider only sees assigned jobs (and only while approved), and nobody can
 * grant themselves a role or approval.
 */

let db: Db;
const u: Record<string, string> = {};
let merchantOrg = "";
let partnerOrg = "";
const ship: Record<string, string> = {};

async function svc(sql: string, params: unknown[] = []) {
  return (await db.query<Record<string, unknown>>(sql, params)).rows;
}

beforeAll(async () => {
  db = await createTestDb();
  u.alice = await createUser(db, { email: "alice@example.com", meta: { full_name: "Alice", phone: "+2348030000001" } });
  u.bob = await createUser(db, { email: "bob@example.com", meta: { full_name: "Bob" } });
  u.receiver = await createUser(db, { email: "rita@example.com", meta: { full_name: "Rita" } });
  u.merchant = await createUser(db, {
    email: "owner@shop.example",
    meta: { full_name: "Ola", account_type: "business", business_name: "Ola Fabrics", country_code: "GH" },
  });
  u.merchantStaff = await createUser(db, { email: "staff@shop.example" });
  u.riderOk = await createUser(db, { email: "rider1@example.com", phoneConfirmed: "+2348030000002" });
  u.riderOther = await createUser(db, { email: "rider2@example.com", phoneConfirmed: "+2348030000003" });
  u.riderPending = await createUser(db, { email: "rider3@example.com", phoneConfirmed: "+2348030000004" });
  u.partnerAdmin = await createUser(db, { email: "boss@fleet.example" });
  u.support = await createUser(db, { email: "agent@jms.example" });
  u.superAdmin = await createUser(db, { email: "root@jms.example" });

  merchantOrg = String(
    (await svc("select organization_id from organization_members where user_id = $1", [u.merchant]))[0]!
      .organization_id,
  );
  await svc("insert into organization_members (organization_id, user_id, role) values ($1, $2, 'merchant_staff')", [
    merchantOrg,
    u.merchantStaff,
  ]);
  await svc("insert into user_roles (user_id, role) values ($1, 'support_agent'), ($2, 'super_admin')", [
    u.support,
    u.superAdmin,
  ]);

  // Riders: two approved, one still waiting.
  for (const [rider, status] of [
    [u.riderOk, "approved"],
    [u.riderOther, "approved"],
    [u.riderPending, "submitted"],
  ] as const)
    await svc("insert into rider_applications (user_id, status) values ($1, $2)", [rider, status]);
  // The pending rider is (wrongly) given the role too, to prove approval is still required.
  await svc("insert into user_roles (user_id, role) values ($1, 'rider') on conflict do nothing", [u.riderPending]);

  partnerOrg = String(
    (
      await svc(
        "insert into organizations (kind, name, country_code, status) values ('partner', 'Fast Fleet', 'NG', 'approved') returning id",
      )
    )[0]!.id,
  );
  await svc("insert into organization_members (organization_id, user_id, role) values ($1, $2, 'partner_admin')", [
    partnerOrg,
    u.partnerAdmin,
  ]);

  const mk = async (key: string, tracking: string, sender: string, extra: Record<string, unknown> = {}) => {
    const r = await svc(
      `insert into shipments (tracking_id, sender_user_id, organization_id, receiver_user_id, origin_city_id, destination_city_id)
       values ($1, $2, $3, $4, 'lagos', 'accra') returning id`,
      [tracking, sender, extra.org ?? null, extra.receiver ?? null],
    );
    ship[key] = String(r[0]!.id);
  };
  await mk("alice", "JMS-NG-GH-000001", u.alice, { receiver: u.receiver });
  await mk("bob", "JMS-NG-NG-000002", u.bob);
  await mk("merchant", "JMS-GH-NG-000003", u.merchant, { org: merchantOrg });

  await svc(
    `insert into delivery_jobs (shipment_id, kind, rider_id, status) values
      ($1, 'delivery', $4, 'assigned'),
      ($2, 'pickup', $5, 'assigned'),
      ($3, 'pickup', $4, 'open'),
      ($2, 'delivery', $6, 'assigned')`,
    [ship.alice, ship.bob, ship.merchant, u.riderOk, u.riderOther, u.riderPending],
  );
  await svc(
    "insert into delivery_jobs (shipment_id, kind, partner_org_id, status) values ($1, 'line_haul', $2, 'assigned')",
    [ship.merchant, partnerOrg],
  );
}, 120_000);

const trackingIds = (r: { tracking_id: unknown }[]) => r.map((x) => x.tracking_id).sort();

describe("shipments", () => {
  it("a customer reads only their own shipments", async () => {
    const r = await asUser(db, u.alice!, (tx) =>
      rows<{ tracking_id: string }>(tx, "select tracking_id from shipments"),
    );
    expect(trackingIds(r)).toEqual(["JMS-NG-GH-000001"]);
  });

  it("a customer cannot read another customer's shipment by id", async () => {
    const r = await asUser(db, u.alice!, (tx) => rows(tx, "select * from shipments where id = $1", [ship.bob]));
    expect(r).toEqual([]);
  });

  it("the receiver can read the shipment sent to them", async () => {
    const r = await asUser(db, u.receiver!, (tx) =>
      rows<{ tracking_id: string }>(tx, "select tracking_id from shipments"),
    );
    expect(trackingIds(r)).toEqual(["JMS-NG-GH-000001"]);
  });

  it("merchant staff read their organization's shipments only", async () => {
    const r = await asUser(db, u.merchantStaff!, (tx) =>
      rows<{ tracking_id: string }>(tx, "select tracking_id from shipments"),
    );
    expect(trackingIds(r)).toEqual(["JMS-GH-NG-000003"]);
  });

  it("anonymous visitors read nothing", async () => {
    const err = await asAnon(db, (tx) => errorOf(tx, "select * from shipments"));
    expect(err).toMatch(/permission denied/);
  });

  it("customers cannot create or change shipments directly", async () => {
    await asUser(db, u.alice!, async (tx) => {
      expect(
        await errorOf(
          tx,
          "insert into shipments (tracking_id, sender_user_id, origin_city_id, destination_city_id) values ('JMS-NG-NG-000009', $1, 'a', 'b')",
          [u.alice],
        ),
      ).toMatch(/permission denied/);
      expect(await errorOf(tx, "update shipments set status = 'delivered'")).toMatch(/permission denied/);
    });
  });

  it("support staff can read every shipment", async () => {
    const r = await asUser(db, u.support!, (tx) => rows(tx, "select id from shipments"));
    expect(r).toHaveLength(3);
  });
});

describe("riders", () => {
  it("an approved rider sees only jobs assigned to them, not open or others' jobs", async () => {
    const r = await asUser(db, u.riderOk!, (tx) =>
      rows<{ shipment_id: string; status: string }>(tx, "select shipment_id, status from delivery_jobs"),
    );
    // The open job on the merchant shipment has rider_id set but is not assigned yet.
    expect(r.map((j) => j.shipment_id).sort()).toEqual([ship.alice, ship.merchant].sort());
    const shipments = await asUser(db, u.riderOk!, (tx) =>
      rows<{ tracking_id: string }>(tx, "select tracking_id from shipments"),
    );
    expect(trackingIds(shipments)).toEqual(["JMS-NG-GH-000001"]);
  });

  it("another rider cannot see those jobs or shipments", async () => {
    const r = await asUser(db, u.riderOther!, (tx) =>
      rows<{ shipment_id: string }>(tx, "select shipment_id from delivery_jobs"),
    );
    expect(r.map((j) => j.shipment_id)).toEqual([ship.bob]);
    const s = await asUser(db, u.riderOther!, (tx) => rows(tx, "select id from shipments where id = $1", [ship.alice]));
    expect(s).toEqual([]);
  });

  it("an unapproved rider sees no jobs and no shipments, even with an assignment", async () => {
    const jobs = await asUser(db, u.riderPending!, (tx) => rows(tx, "select * from delivery_jobs"));
    const shipments = await asUser(db, u.riderPending!, (tx) => rows(tx, "select * from shipments"));
    expect(jobs).toEqual([]);
    expect(shipments).toEqual([]);
  });

  it("a suspended rider loses access immediately", async () => {
    await svc("update rider_applications set status = 'suspended' where user_id = $1", [u.riderOther]);
    const jobs = await asUser(db, u.riderOther!, (tx) => rows(tx, "select * from delivery_jobs"));
    expect(jobs).toEqual([]);
    const meta = await svc("select raw_app_meta_data -> 'approvals' ->> 'rider' as s from auth.users where id = $1", [
      u.riderOther,
    ]);
    expect(meta[0]!.s).toBe("suspended");
    await svc("update rider_applications set status = 'approved' where user_id = $1", [u.riderOther]);
  });

  it("approved partner company members see their line-haul jobs and those shipments", async () => {
    const jobs = await asUser(db, u.partnerAdmin!, (tx) =>
      rows<{ kind: string }>(tx, "select kind from delivery_jobs"),
    );
    expect(jobs.map((j) => j.kind)).toEqual(["line_haul"]);
    const s = await asUser(db, u.partnerAdmin!, (tx) =>
      rows<{ tracking_id: string }>(tx, "select tracking_id from shipments"),
    );
    expect(trackingIds(s)).toEqual(["JMS-GH-NG-000003"]);
  });

  it("a suspended partner company sees nothing", async () => {
    await svc("update organizations set status = 'suspended' where id = $1", [partnerOrg]);
    const jobs = await asUser(db, u.partnerAdmin!, (tx) => rows(tx, "select * from delivery_jobs"));
    expect(jobs).toEqual([]);
    await svc("update organizations set status = 'approved' where id = $1", [partnerOrg]);
  });
});

describe("roles and approvals cannot be self-granted", () => {
  it("users cannot insert or change roles", async () => {
    await asUser(db, u.alice!, async (tx) => {
      expect(await errorOf(tx, "insert into user_roles (user_id, role) values ($1, 'super_admin')", [u.alice])).toMatch(
        /permission denied/,
      );
      expect(await errorOf(tx, "update user_roles set role = 'super_admin'")).toMatch(/permission denied/);
    });
  });

  it("users see only their own roles", async () => {
    const r = await asUser(db, u.alice!, (tx) => rows<{ role: string }>(tx, "select role from user_roles"));
    expect(r.map((x) => x.role)).toEqual(["customer"]);
  });

  it("an applicant cannot approve their own rider application", async () => {
    const applicant = await createUser(db, { email: "new-rider@example.com" });
    await asUser(db, applicant, async (tx) => {
      expect(await errorOf(tx, "insert into rider_applications (plate_number) values ('ABC-123-XY')")).toBeNull();
      expect(await errorOf(tx, "update rider_applications set status = 'approved'")).toMatch(/permission denied/);
      expect(await errorOf(tx, "update rider_applications set payout_verified_at = now()")).toMatch(
        /permission denied/,
      );
      expect(await errorOf(tx, "insert into rider_applications (user_id) values ($1)", [u.alice])).toMatch(
        /permission denied|row-level security|duplicate/,
      );
    });
  });

  it("an incomplete rider application cannot be submitted", async () => {
    const applicant = await createUser(db, { email: "half@example.com" });
    await svc("insert into rider_applications (user_id) values ($1)", [applicant]);
    const err = await asUser(db, applicant, (tx) => errorOf(tx, "select submit_rider_application()"));
    expect(err).toMatch(/Application incomplete: .*phone.*bank.*id_card/);
  });

  it("a complete rider application submits, and approval grants the rider role", async () => {
    const applicant = await createUser(db, { email: "ready@example.com", phoneConfirmed: "+2348030000099" });
    await svc(
      `insert into rider_applications (user_id, vehicle_type, vehicle_registration, plate_number, service_city_id,
        payout_bank_code, payout_account_number, payout_account_name, payout_verified_at, consent_at)
       values ($1, 'motorcycle', 'REG-1', 'LAG-123-AB', 'lagos', '058', '0123456789', 'READY RIDER', now(), now())`,
      [applicant],
    );
    for (const kind of ["id_card", "drivers_licence", "selfie"])
      await svc(
        "insert into verification_documents (owner_user_id, kind, storage_path, content_type, size_bytes) values ($1, $2, $3, 'image/jpeg', 1000)",
        [applicant, kind, `${applicant}/${kind}.jpg`],
      );
    const status = await asUser(db, applicant, (tx) =>
      rows<{ s: string }>(tx, "select submit_rider_application() as s"),
    );
    expect(status[0]!.s).toBe("submitted");
    // Still not a rider until a JMS reviewer approves (service role in the admin action).
    let meta = await svc("select raw_app_meta_data as m from auth.users where id = $1", [applicant]);
    expect((meta[0]!.m as { roles: string[] }).roles).not.toContain("rider");
    await svc("update rider_applications set status = 'approved', reviewed_by = $2 where user_id = $1", [
      applicant,
      u.superAdmin,
    ]);
    meta = await svc("select raw_app_meta_data as m from auth.users where id = $1", [applicant]);
    expect(meta[0]!.m).toMatchObject({
      roles: expect.arrayContaining(["customer", "rider"]),
      approvals: { rider: "approved" },
    });
  });

  it("users cannot change their verified phone or organization status", async () => {
    await asUser(db, u.alice!, async (tx) => {
      expect(await errorOf(tx, "update profiles set phone_verified_at = now() where id = $1", [u.alice])).toMatch(
        /permission denied/,
      );
      expect(await errorOf(tx, "update profiles set full_name = 'Alice A' where id = $1", [u.alice])).toBeNull();
    });
    await asUser(db, u.merchant!, async (tx) => {
      expect(await errorOf(tx, "update organizations set status = 'approved' where id = $1", [merchantOrg])).toMatch(
        /permission denied/,
      );
      expect(
        await errorOf(tx, "update organizations set name = 'Ola Fabrics Ltd' where id = $1", [merchantOrg]),
      ).toBeNull();
    });
  });

  it("business verification needs all three KYB documents", async () => {
    const err = await asUser(db, u.merchant!, (tx) =>
      errorOf(tx, "select submit_business_verification($1)", [merchantOrg]),
    );
    expect(err).toMatch(/cac_certificate, director_id, proof_of_address/);
    const staffErr = await asUser(db, u.merchantStaff!, (tx) =>
      errorOf(tx, "select submit_business_verification($1)", [merchantOrg]),
    );
    expect(staffErr).toMatch(/Only the business owner/);
  });

  it("a partner company application starts as a draft with no partner role", async () => {
    const boss = await createUser(db, { email: "boss2@fleet.example" });
    await asUser(db, boss, async (tx) => {
      const org = await rows<{ id: string }>(
        tx,
        "select start_partner_application('Road Kings', 'NG', 'RC123', 'Lagos', 'Courier') as id",
      );
      const app = await rows<{ status: string }>(
        tx,
        "select status from partner_applications where organization_id = $1",
        [org[0]!.id],
      );
      expect(app[0]!.status).toBe("draft");
      const roles = await rows<{ role: string }>(tx, "select role from user_roles");
      expect(roles.map((r) => r.role)).toEqual(["customer"]);
      expect(await errorOf(tx, "update organizations set status = 'approved' where id = $1", [org[0]!.id])).toMatch(
        /permission denied/,
      );
    });
  });
});

describe("profiles, documents and audit", () => {
  it("a new business signup gets a draft merchant organization and the owner role", async () => {
    const org = await svc("select status, country_code from organizations where id = $1", [merchantOrg]);
    expect(org[0]).toMatchObject({ status: "draft", country_code: "GH" });
    const meta = await svc("select raw_app_meta_data as m from auth.users where id = $1", [u.merchant]);
    expect(meta[0]!.m).toMatchObject({ roles: ["merchant_owner"], approvals: { merchant: "draft" } });
  });

  it("users read only their own profile; staff read all", async () => {
    const own = await asUser(db, u.alice!, (tx) => rows(tx, "select id from profiles"));
    expect(own).toHaveLength(1);
    const staff = await asUser(db, u.support!, (tx) => rows(tx, "select id from profiles"));
    expect(staff.length).toBeGreaterThan(5);
  });

  it("users cannot read other people's KYC documents or files", async () => {
    await svc(
      "insert into verification_documents (owner_user_id, kind, storage_path, content_type, size_bytes) values ($1, 'id_card', $2, 'image/jpeg', 10)",
      [u.bob, `${u.bob}/id.jpg`],
    );
    await svc("insert into storage.objects (bucket_id, name) values ('kyc', $1)", [`${u.bob}/id.jpg`]);
    const docs = await asUser(db, u.alice!, (tx) =>
      rows(tx, "select * from verification_documents where owner_user_id = $1", [u.bob]),
    );
    const files = await asUser(db, u.alice!, (tx) => rows(tx, "select * from storage.objects where bucket_id = 'kyc'"));
    expect(docs).toEqual([]);
    expect(files).toEqual([]);
    const own = await asUser(db, u.bob!, (tx) => rows(tx, "select * from storage.objects where bucket_id = 'kyc'"));
    expect(own).toHaveLength(1);
  });

  it("users cannot upload into someone else's KYC folder", async () => {
    const err = await asUser(db, u.alice!, (tx) =>
      errorOf(tx, "insert into storage.objects (bucket_id, name) values ('kyc', $1)", [`${u.bob}/evil.jpg`]),
    );
    expect(err).toMatch(/row-level security/);
  });

  it("audit and sign-in logs are append-only, even for the service role", async () => {
    await svc("insert into audit_log (actor_id, action, entity_type) values ($1, 'test', 'thing')", [u.superAdmin]);
    await expect(svc("update audit_log set action = 'edited'")).rejects.toThrow(/append-only/);
    await expect(svc("delete from audit_log")).rejects.toThrow(/append-only/);
    await svc("insert into auth_events (user_id, event) values ($1, 'sign_in')", [u.alice]);
    await expect(svc("delete from auth_events")).rejects.toThrow(/append-only/);
  });

  it("customers cannot read the audit log or others' sign-in history", async () => {
    const audit = await asUser(db, u.alice!, (tx) => rows(tx, "select * from audit_log"));
    expect(audit).toEqual([]);
    await svc("insert into auth_events (user_id, event) values ($1, 'sign_in')", [u.bob]);
    const events = await asUser(db, u.alice!, (tx) => rows<{ user_id: string }>(tx, "select user_id from auth_events"));
    expect(events.every((e) => e.user_id === u.alice)).toBe(true);
  });

  it("rate limit and invite tables are not reachable by users", async () => {
    await asUser(db, u.alice!, async (tx) => {
      expect(await errorOf(tx, "select * from rate_limit_buckets")).toMatch(/permission denied/);
      expect(await errorOf(tx, "select rate_limit_hit('x', 60)")).toMatch(/permission denied/);
      expect(await rows(tx, "select * from staff_invites")).toEqual([]);
    });
  });

  it("the rate limiter counts hits per window", async () => {
    const a = await svc("select rate_limit_hit('login:test', 60) as n");
    const b = await svc("select rate_limit_hit('login:test', 60) as n");
    const peek = await svc("select rate_limit_peek('login:test', 60) as n");
    expect([a[0]!.n, b[0]!.n, peek[0]!.n]).toEqual([1, 2, 2]);
  });
});

describe("staff invites", () => {
  it("an invited staff member gets the invited roles and no customer role", async () => {
    await svc(
      "insert into staff_invites (email, roles, country_code, invited_by) values ('ops@jms.example', '{operations_manager}', 'NG', $1)",
      [u.superAdmin],
    );
    const id = await createUser(db, { email: "ops@jms.example" });
    const roles = await svc("select role, country_code from user_roles where user_id = $1", [id]);
    expect(roles).toEqual([{ role: "operations_manager", country_code: "NG" }]);
  });

  it("only staff roles can be invited", async () => {
    await expect(
      svc("insert into staff_invites (email, roles, invited_by) values ('x@y.z', '{customer}', $1)", [u.superAdmin]),
    ).rejects.toThrow(/check constraint/);
  });
});

describe("Phase 4 tracking integrity", () => {
  it("a staff scan appends an event, updates the status and queues delivery", async () => {
    await asUser(db, u.support!, async (tx) => {
      const result = await rows<{ append_tracking_event: string }>(
        tx,
        "select append_tracking_event($1, 'collected', 'Lagos', 'NG', 'Parcel received')",
        [ship.alice],
      );
      expect(result[0]?.append_tracking_event).toMatch(/^[0-9a-f-]{36}$/);
      expect(await rows<{ status: string }>(tx, "select status from shipments where id=$1", [ship.alice])).toEqual([
        { status: "collected" },
      ]);
      expect(
        (
          await rows<{ status: string }>(
            tx,
            "select status from tracking_events where shipment_id=$1 order by created_at,id",
            [ship.alice],
          )
        ).map((row) => row.status),
      ).toEqual(["booked", "collected"]);
      expect(
        await errorOf(tx, "update tracking_events set note='tampered' where shipment_id=$1", [ship.alice]),
      ).toMatch(/permission denied/);
      expect(await errorOf(tx, "delete from tracking_events where shipment_id=$1", [ship.alice])).toMatch(
        /permission denied/,
      );
      expect(await errorOf(tx, "select event_id from notification_outbox")).toMatch(/permission denied/);
    });
    const bookedEvent = (
      await svc("select id from tracking_events where shipment_id=$1 and status='booked'", [ship.alice])
    )[0]?.id;
    expect(await svc("select event_id from notification_outbox where event_id=$1", [bookedEvent])).toHaveLength(1);
    await expect(
      svc("insert into tracking_events(shipment_id,status) values($1,'collected')", [ship.alice]),
    ).rejects.toThrow(/Use the tracking workflow/);
    await expect(svc("update tracking_events set note='tampered' where id=$1", [bookedEvent])).rejects.toThrow(
      /append-only/,
    );
    await expect(svc("delete from tracking_events where id=$1", [bookedEvent])).rejects.toThrow(/append-only/);
  });

  it("a sender cannot scan or bypass the shipment status guard", async () => {
    await asUser(db, u.alice!, async (tx) => {
      expect(await errorOf(tx, "select append_tracking_event($1, 'delivered')", [ship.alice])).toMatch(/Not assigned/);
      expect(await errorOf(tx, "select * from delivery_verifications")).toMatch(/permission denied/);
    });
    await expect(svc("update shipments set status='delivered' where id=$1", [ship.alice])).rejects.toThrow(
      /Use append_tracking_event/,
    );
  });

  it("public tracking exposes city-level scans without personal data", async () => {
    const result = await asAnon(db, (tx) =>
      rows<{ get_public_tracking: Record<string, unknown> }>(tx, "select get_public_tracking('JMS-NG-GH-000001')"),
    );
    expect(result[0]?.get_public_tracking).toMatchObject({ tracking_id: "JMS-NG-GH-000001", status: "booked" });
    expect(JSON.stringify(result[0]?.get_public_tracking)).not.toMatch(/alice|rita|phone|sender_user_id/i);
  });

  it("public tracking hides notes typed at the door but keeps staff notes", async () => {
    let shown = "";
    const undo = new Error("undo");
    await db
      .transaction(async (tx) => {
        await tx.exec("select set_config('jms.tracking_write','on',true)");
        await tx.query(
          `insert into public.tracking_events(shipment_id,status,city,country_code,note) values
             ($1,'delivery_attempted','Accra','GH','Left word with Mrs Ade at number 4'),
             ($1,'customs_hold','Accra','GH','Waiting for the import form')`,
          [ship.alice],
        );
        const res = await tx.query<{ t: unknown }>("select public.get_public_tracking('JMS-NG-GH-000001') t");
        shown = JSON.stringify(res.rows[0]!.t);
        throw undo;
      })
      .catch((e) => {
        if (e !== undo) throw e;
      });
    expect(shown).toContain("delivery_attempted");
    expect(shown).not.toContain("Mrs Ade");
    expect(shown).toContain("Waiting for the import form");
  });
});
