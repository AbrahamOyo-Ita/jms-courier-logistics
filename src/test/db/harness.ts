import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

/**
 * Runs the real migrations in supabase/migrations against an in-process Postgres
 * (PGlite) with a small Supabase shim, so Row Level Security can be tested without
 * Docker or a hosted project. Each `as*` helper runs inside a transaction with the
 * same role and JWT claims PostgREST would set, and rolls back unless told not to.
 */

const ROOT = join(__dirname, "..", "..", "..");
const MIGRATIONS = join(ROOT, "supabase", "migrations");

export type Db = PGlite;
export type Tx = Transaction;

export async function createTestDb(): Promise<Db> {
  const db = new PGlite({ extensions: { citext, pgcrypto } });
  await db.exec(readFileSync(join(__dirname, "supabase-shim.sql"), "utf8"));
  // `supabase db push` runs migrations without `extensions` on the path: an unqualified
  // extension type must fail here, not in production.
  await db.exec(`set search_path = "$user", public;`);
  for (const file of readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    try {
      await db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
    } catch (err) {
      throw new Error(`Migration ${file} failed: ${(err as Error).message}`);
    }
  }
  // What the Data API uses (api.extra_search_path in supabase/config.jsonc).
  await db.exec("set search_path = public, extensions;");
  return db;
}

/** Creates an auth user the way Supabase Auth does (fires our auth.users triggers). */
export async function createUser(
  db: Db,
  opts: { email: string; meta?: Record<string, unknown>; phoneConfirmed?: string },
): Promise<string> {
  const res = await db.query<{ id: string }>(
    "insert into auth.users (email, raw_user_meta_data, email_confirmed_at) values ($1, $2, now()) returning id",
    [opts.email, JSON.stringify(opts.meta ?? {})],
  );
  const id = res.rows[0]!.id;
  if (opts.phoneConfirmed) {
    await db.query("update auth.users set phone = $2, phone_confirmed_at = now() where id = $1", [
      id,
      opts.phoneConfirmed.replace(/^\+/, ""),
    ]);
  }
  return id;
}

async function withRole<T>(
  db: Db,
  role: "anon" | "authenticated" | "service_role",
  claims: object,
  fn: (tx: Tx) => Promise<T>,
) {
  let out!: T;
  try {
    await db.transaction(async (tx) => {
      await tx.exec(`set local role ${role}`);
      await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
      out = await fn(tx);
      // Never keep test writes made through API roles: every case starts clean.
      throw ROLLBACK;
    });
  } catch (err) {
    if (err !== ROLLBACK) throw err;
  }
  return out;
}
const ROLLBACK = Symbol("rollback");

/** Two-factor verified by default (staff policies need it); pass "aal1" for a password-only session. */
export const asUser = <T>(db: Db, userId: string, fn: (tx: Tx) => Promise<T>, aal: "aal1" | "aal2" = "aal2") =>
  withRole(db, "authenticated", { sub: userId, role: "authenticated", aal }, fn);
export const asAnon = <T>(db: Db, fn: (tx: Tx) => Promise<T>) => withRole(db, "anon", { role: "anon" }, fn);

/** Rows visible to the caller. */
export async function rows<T = Record<string, unknown>>(tx: Tx, sql: string, params: unknown[] = []): Promise<T[]> {
  return (await tx.query<T>(sql, params)).rows;
}

/** Resolves to the Postgres error message, or null if the statement succeeded. */
export async function errorOf(tx: Tx, sql: string, params: unknown[] = []): Promise<string | null> {
  try {
    await tx.exec("savepoint try_stmt");
    await tx.query(sql, params);
    await tx.exec("release savepoint try_stmt");
    return null;
  } catch (err) {
    await tx.exec("rollback to savepoint try_stmt");
    return (err as Error).message;
  }
}
