import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { asAnon, createTestDb, rows, type Db } from "./harness";

/**
 * Phase 9 security review: a whole-schema RLS audit plus the launch migration.
 * Runs every migration, then inspects the catalog, so a table added later without RLS
 * fails here even if nobody wrote a test for it.
 */
let db: Db;
beforeAll(async () => {
  db = await createTestDb();
}, 120_000);
afterAll(async () => db?.close());

describe("RLS audit", () => {
  it("enables row level security on every table in the public schema", async () => {
    const res = await db.query<{ table: string }>(
      `select c.relname as table from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity order by 1`,
    );
    expect(res.rows.map((r) => r.table)).toEqual([]);
  });

  it("has no write policy that anonymous visitors can use", async () => {
    // Supabase grants table privileges to anon by default; RLS policies are what decide.
    // Every public write (contact form, newsletter, route interest) goes through a
    // rate-limited server action with the service role instead.
    const res = await db.query<{ table: string; policy: string }>(
      `select tablename as table, policyname as policy from pg_policies
        where schemaname in ('public','storage') and cmd in ('INSERT','UPDATE','DELETE','ALL')
          and (roles @> array['anon']::name[] or roles @> array['public']::name[]) order by 1, 2`,
    );
    expect(res.rows).toEqual([]);
  });

  it("keeps SECURITY DEFINER functions out of reach of anon unless deliberately public", async () => {
    const res = await db.query<{ fn: string }>(
      `select p.proname as fn from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute') order by 1`,
    );
    expect(res.rows.map((r) => r.fn)).toEqual(PUBLIC_DEFINER_FUNCTIONS);
  });
});

/** Reviewed: each is safe for anonymous callers (read-only lookups for public pages). */
const PUBLIC_DEFINER_FUNCTIONS: string[] = [
  "buy_ship_fee", // pure fee arithmetic over the public fee rules
  "delivered_shipment_count", // one aggregate number for the marketing stats row
  "get_public_tracking", // limited public tracking view (no names, phones or addresses)
];

describe("offices", () => {
  it("backfills slugs and flags the approximate head-office location", async () => {
    const office = await db.query<{ slug: string; approximate_location: boolean; placeholder: boolean }>(
      "select slug, approximate_location, placeholder from public.offices where id = 'calabar-head-office'",
    );
    expect(office.rows[0]).toEqual({ slug: "calabar", approximate_location: true, placeholder: true });
  });

  it("is publicly readable only while active", async () => {
    await db.query("insert into public.offices(id,slug,city_id,name,address,kind,is_active) values('lagos-hub','lagos-hub','lagos','JMS Lagos hub','Test address','hub',false)");
    const visible = await asAnon(db, (tx) => rows<{ id: string }>(tx, "select id from public.offices order by id"));
    expect(visible.map((o) => o.id)).toEqual(["calabar-head-office"]);
  });

  it("rejects malformed slugs", async () => {
    await expect(
      db.query("insert into public.offices(id,slug,city_id,name,address,kind) values('x','Bad Slug','lagos','X','Y','hub')"),
    ).rejects.toThrow(/offices_slug_format/);
  });
});
