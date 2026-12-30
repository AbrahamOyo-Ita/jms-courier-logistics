import "server-only";

import { servicesStatus, type ServiceStatus } from "@/lib/config/env-registry";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

/**
 * Launch readiness (Phase 9 + PART C). Two halves:
 * - services: which provider keys are present (presence only; values never leave the server);
 * - data: business facts still marked [PLACEHOLDER] in the database, each linked to the
 *   admin screen where staff replace it.
 */

export type DataCheck = {
  id: string;
  label: string;
  /** PART C item this closes, when there is one. */
  partC?: number;
  ok: boolean | null; // null = could not check (no database)
  detail: string;
  href?: string;
};

export function serviceReadiness(): ServiceStatus[] {
  return servicesStatus(process.env);
}

let warned = false;
/** Called once from instrumentation.ts: a loud, value-free list of missing launch keys. */
export function logReadinessAtBoot() {
  if (warned || process.env.NODE_ENV !== "production") return;
  warned = true;
  const missing = serviceReadiness().flatMap((s) => (s.need === "launch" ? s.missing : []));
  if (missing.length)
    console.warn(JSON.stringify({ level: "warn", msg: "launch_config_missing", missing, see: "/admin/launch and docs/environment.md" }));
}

type Eq = [column: string, value: string | boolean];

/** Row count with optional equality filters (head request: no rows are transferred). */
async function count(table: string, ...filters: Eq[]) {
  let q = adminDb().from(table).select("*", { count: "exact", head: true });
  for (const [column, value] of filters) q = q.eq(column, value);
  const { count: n, error } = await q;
  if (error) throw error;
  // A count on a missing table comes back with no error and no count, so null is a failure.
  if (n === null) throw new Error(`No count for ${table}. The table may be missing.`);
  return n;
}

async function check(
  base: Omit<DataCheck, "ok" | "detail">,
  run: () => Promise<{ ok: boolean; detail: string }>,
): Promise<DataCheck> {
  try {
    return { ...base, ...(await run()) };
  } catch {
    return { ...base, ok: false, detail: "Could not read this from the database. Are all migrations applied?" };
  }
}

export async function dataReadiness(): Promise<DataCheck[]> {
  if (!adminConfigured()) {
    return [{ id: "database", label: "Database connected", ok: null, detail: "Supabase keys are not set, so nothing in the database can be checked yet." }];
  }
  const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  return Promise.all([
    check({ id: "migrations", label: "Latest migrations applied" }, async () => {
      await count("buy_ship_fee_rules");
      await count("hs_codes");
      await count("transport_notices");
      return {
        ok: true,
        detail: "Logistics and transport tables are present. Security rules can't be checked from here: run supabase migration list and confirm nothing is pending.",
      };
    }),
    check({ id: "super-admin", label: "At least one super admin", href: "/admin/staff" }, async () => {
      const n = await count("user_roles", ["role", "super_admin"]);
      return { ok: n > 0, detail: n ? plural(n, "super admin") : "No super admin yet. See docs/deployment.md, step 6." };
    }),
    check({ id: "routes", label: "Active routes with confirmed rate cards", partC: 5, href: "/admin/routes" }, async () => {
      // A route is bookable only with a published, non-placeholder rate card (getNetwork).
      const db = adminDb();
      const [{ data: routes, error: e1 }, { data: cards, error: e2 }] = await Promise.all([
        db.from("routes").select("id").eq("is_active", true),
        db.from("rate_cards").select("route_id,effective_to").eq("is_published", true).eq("placeholder", false),
      ]);
      if (e1 || e2) throw e1 ?? e2;
      const now = Date.now();
      const priced = new Set((cards ?? []).filter((c) => !c.effective_to || new Date(c.effective_to).getTime() > now).map((c) => c.route_id));
      const active = routes?.length ?? 0;
      const unpriced = (routes ?? []).filter((r) => !priced.has(r.id)).length;
      return {
        ok: active > 0 && unpriced === 0,
        detail: `${plural(active, "active route")}; ${plural(unpriced, "route")} without a confirmed, published rate card (not bookable yet).`,
      };
    }),
    check({ id: "buy-ship-fee", label: "Buy & Ship fee rule confirmed", partC: 7, href: "/admin/settings/compliance" }, async () => {
      const n = await count("buy_ship_fee_rules", ["is_placeholder", true]);
      return { ok: n === 0, detail: n ? `${plural(n, "currency", "currencies")} still on the placeholder rule. Quotes are blocked until confirmed.` : "Confirmed." };
    }),
    check({ id: "kyc-threshold", label: "Identity-check threshold confirmed", href: "/admin/settings/compliance" }, async () => {
      const n = await count("compliance_settings", ["is_placeholder", true]);
      return { ok: n === 0, detail: n ? `${plural(n, "currency", "currencies")} still on the placeholder threshold.` : "Confirmed." };
    }),
    check({ id: "counter-payments", label: "Counter payment methods confirmed", href: "/admin/settings/compliance" }, async () => {
      const n = await count("counter_payment_methods", ["is_placeholder", true]);
      return { ok: n === 0, detail: n ? "Counters accept cash, transfer and POS until a super admin confirms which ones JMS allows." : "Confirmed." };
    }),
    check({ id: "prohibited", label: "Prohibited items list reviewed", href: "/admin/settings/prohibited-items" }, async () => {
      const n = await count("prohibited_items", ["placeholder", true]);
      return { ok: n === 0, detail: n ? `${plural(n, "category", "categories")} still marked draft.` : "Reviewed." };
    }),
    check({ id: "offices", label: "Offices and hubs entered", partC: 6, href: "/admin/hub" }, async () => {
      const n = await count("offices");
      return { ok: n > 0, detail: n ? plural(n, "office") : "No offices in the database yet." };
    }),
    check({ id: "demo-data", label: "No demo accounts (production only)" }, async () => {
      // Demo accounts are created only by scripts/demo-data.mjs, always on this domain.
      let found = 0;
      for (let page = 1; page <= 20; page++) {
        const { data, error } = await adminDb().auth.admin.listUsers({ page, perPage: 200 });
        if (error) throw error;
        found += data.users.filter((u) => u.email?.endsWith("@demo.jmslogistics.test")).length;
        if (data.users.length < 200) break;
      }
      const production = process.env.VERCEL_ENV === "production";
      return {
        ok: found === 0 || !production,
        detail: found
          ? `${plural(found, "demo account")} found.${production ? " Remove them: this is production." : " Fine on staging."}`
          : "None found.",
      };
    }),
    check({ id: "cms", label: "Marketing content confirmed (photos, stats, logos, reviews)", partC: 9, href: "/admin/placeholders" }, async () => {
      const tables = ["hero_slides", "stats", "partner_logos", "testimonials"];
      const counts = await Promise.all(tables.map((t) => count(t, ["placeholder", true])));
      const total = counts.reduce((a, b) => a + b, 0);
      return { ok: total === 0, detail: total ? `${plural(total, "placeholder entry", "placeholder entries")}; hidden in production until replaced.` : "No placeholders left." };
    }),
  ]);
}
