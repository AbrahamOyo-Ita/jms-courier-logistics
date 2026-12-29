// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { asUser, createTestDb, createUser, errorOf, rows, type Db } from "./harness";

/** Pre-launch audit guards (20261229000000_security_hardening.sql). */
let db: Db;
const id: Record<string, string> = {};
const STAFF = ["super_admin", "country_admin", "finance_officer", "support_agent", "transport_manager"] as const;

beforeAll(async () => {
  db = await createTestDb();
  id.customer = await createUser(db, { email: "customer@example.com" });
  id.rider = await createUser(db, { email: "rider@example.com" });
  id.merchant = await createUser(db, {
    email: "merchant@example.com",
    meta: { account_type: "business", business_name: "Acme Ltd" },
  });
  await db.query("insert into public.user_roles(user_id, role) values ($1, 'rider')", [id.rider]);
  for (const role of STAFF) {
    id[role] = await createUser(db, { email: `${role}@example.com` });
    await db.query("insert into public.user_roles(user_id, role) values ($1, $2)", [id[role], role]);
  }
}, 120_000);
afterAll(async () => db?.close());

const profileIds = (user: string, aal: "aal1" | "aal2") =>
  asUser(db, user, async (tx) => (await rows<{ id: string }>(tx, "select id from public.profiles")).map((r) => r.id), aal);

describe("staff two-factor in the database", () => {
  it.each(STAFF)("%s sees customer records only after two-factor", async (role) => {
    expect(await profileIds(id[role]!, "aal1")).toEqual([id[role]]);
    expect(await profileIds(id[role]!, "aal2")).toContain(id.customer);
  });

  it("a password-only staff session cannot run staff functions", async () => {
    await asUser(
      db,
      id.super_admin!,
      async (tx) => {
        const res = await rows<{ staff: boolean; admin: boolean }>(
          tx,
          "select private.is_staff() staff, private.has_role('super_admin') admin",
        );
        expect(res[0]).toEqual({ staff: false, admin: false });
        expect(await rows(tx, "select id from public.audit_log")).toEqual([]);
      },
      "aal1",
    );
  });

  it("staff can still sign in and set up two-factor: own profile and roles stay readable", async () => {
    await asUser(
      db,
      id.super_admin!,
      async (tx) => {
        expect(await rows(tx, "select id from public.profiles where id = auth.uid()")).toHaveLength(1);
        const roles = await rows<{ role: string }>(tx, "select role from public.user_roles");
        expect(roles.map((r) => r.role)).toContain("super_admin");
        expect(await errorOf(tx, "select * from public.my_sessions()")).toBeNull();
      },
      "aal1",
    );
  });

  it("customers, merchants and riders keep working without two-factor", async () => {
    expect(await profileIds(id.customer!, "aal1")).toEqual([id.customer]);
    await asUser(
      db,
      id.rider!,
      async (tx) => {
        expect(await rows(tx, "select private.has_role('rider') ok")).toEqual([{ ok: true }]);
        expect(await rows(tx, "select private.has_any_role(array['rider']::public.app_role[]) ok")).toEqual([{ ok: true }]);
      },
      "aal1",
    );
    await asUser(
      db,
      id.merchant!,
      async (tx) => {
        expect(await rows(tx, "select private.has_role('merchant_owner') ok")).toEqual([{ ok: true }]);
        expect(await rows(tx, "select name from public.organizations")).toEqual([{ name: "Acme Ltd" }]);
      },
      "aal1",
    );
  });

  it("the service role still reads everything without an aal claim", async () => {
    await db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "service_role" })]);
      const all = await tx.query("select id from public.profiles");
      expect(all.rows.length).toBe(3 + STAFF.length);
      expect((await tx.query("select private.is_staff() ok")).rows).toEqual([{ ok: false }]);
    });
  });
});

describe("policies run for signed-in users", () => {
  // Tables read only through the server (service role); a refusal there is intended.
  const refused = /permission denied for table/;

  it("no policy fails because it calls a function the user may not execute", async () => {
    const tables = (
      await db.query<{ t: string }>("select distinct tablename t from pg_policies where schemaname = 'public' order by 1")
    ).rows;
    const broken: string[] = [];
    await asUser(db, id.customer!, async (tx) => {
      for (const { t } of tables) {
        const err = await errorOf(tx, `select 1 from public.${t} limit 1`);
        if (err && !refused.test(err)) broken.push(`${t}: ${err}`);
      }
    });
    expect(broken).toEqual([]);
  });
});
