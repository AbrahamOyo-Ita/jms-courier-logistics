import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { textPages } from "@/lib/cms/page-catalog";
import { asAnon, asUser, createTestDb, createUser, errorOf, rows, type Db } from "./harness";

let db: Db;
let user = "";

beforeAll(async () => {
  db = await createTestDb();
  user = await createUser(db, { email: "customer@example.com" });
  await db.exec(`
    insert into public.page_texts(page, original, value) values ('home', 'Old heading', 'New heading');
    insert into public.site_settings(key, value) values ('contact', '{"phone":"+234 900 000 0000"}');
  `);
}, 120_000);
afterAll(() => db.close());

describe("website content", () => {
  it("lets visitors read the wording and settings, but not who changed them", async () => {
    await asAnon(db, async (tx) => {
      expect(await rows(tx, "select page, original, value from public.page_texts")).toEqual([
        { page: "home", original: "Old heading", value: "New heading" },
      ]);
      expect(await rows(tx, "select key from public.site_settings")).toEqual([{ key: "contact" }]);
      expect(await errorOf(tx, "select updated_by from public.page_texts")).toMatch(/permission denied/);
      expect(await errorOf(tx, "select updated_by from public.site_settings")).toMatch(/permission denied/);
    });
  });

  it("lets nobody change them through the public API", async () => {
    for (const as of [asAnon, (d: Db, fn: Parameters<typeof asAnon>[1]) => asUser(d, user, fn)])
      await as(db, async (tx) => {
        expect(
          await errorOf(tx, "insert into public.page_texts(page, original, value) values ('home', 'a', 'b')"),
        ).toMatch(/permission denied/);
        expect(await errorOf(tx, "update public.page_texts set value = 'x'")).toMatch(/permission denied/);
        expect(await errorOf(tx, "delete from public.site_settings")).toMatch(/permission denied/);
      });
  });

  it("keeps one row for each wording on a page, and only known settings", async () => {
    await db.query(
      `insert into public.page_texts(page, original, value) values ('home', 'Old heading', 'Newer heading')
       on conflict (page, original_hash) do update set value = excluded.value`,
    );
    expect((await db.query("select value from public.page_texts")).rows).toEqual([{ value: "Newer heading" }]);
    await expect(db.query("insert into public.site_settings(key, value) values ('other', '{}')")).rejects.toThrow(
      /check constraint/,
    );
  });

  it("accepts the key of every page in the editor", async () => {
    const keys = textPages().map((p) => p.key);
    const { rows: bad } = await db.query<{ k: string }>(
      `select k from unnest($1::text[]) k where not (k ~ '^[a-z0-9]+([/-][a-z0-9]+)*$' and length(k) <= 120)`,
      [keys],
    );
    expect(bad).toEqual([]);
  });

  it("takes a job off the site after its closing date", async () => {
    const add = (slug: string, closes: string) =>
      db.query(
        `insert into public.job_openings(slug, title, team, location, employment_type, summary, responsibilities,
           requirements, posted_at, is_active, placeholder, closes_at)
         values ($1, $1, 'Operations', 'Calabar', 'Full-time', 'x', '{}', '{}', current_date, true, false, ${closes})`,
        [slug],
      );
    await add("open", "null");
    await add("today", "(now() at time zone 'Africa/Lagos')::date");
    await add("closed", "(now() at time zone 'Africa/Lagos')::date - 1");
    await asAnon(db, async (tx) => {
      const seen = await rows<{ slug: string }>(
        tx,
        "select slug from public.job_openings where slug in ('open','today','closed') order by slug",
      );
      expect(seen.map((r) => r.slug)).toEqual(["open", "today"]);
    });
  });
});
