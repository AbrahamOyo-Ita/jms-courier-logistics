import Link from "next/link";
import { ShoppingBag } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { BuyShipChip } from "@/components/buyship/status";
import { BUY_SHIP_STATUSES, BUY_SHIP_STATUS_META } from "@/lib/buyship/schema";
import { formatMoney } from "@/lib/pricing/engine";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

export const metadata = { title: "Buy & Ship" };
const ROLES = ["super_admin", "country_admin", "operations_manager"] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const session = await requireStaffPage(ROLES);
  const { status } = await searchParams;
  const filter = (BUY_SHIP_STATUSES as readonly string[]).includes(status ?? "") ? status! : "active";
  const scope = await getAdminScope();
  let rows: { id: string; reference: string; status: string; total_minor: number | null; currency: string; created_at: string; destination_city_id: string }[] = [];
  const counts = new Map<string, number>();
  if (session.kind === "user" && adminConfigured() && scope.available && scope.originCities?.length !== 0) {
    let q = adminDb()
      .from("buy_ship_requests")
      .select("id,reference,status,total_minor,currency,created_at,destination_city_id")
      .order("created_at", { ascending: true })
      .limit(300);
    if (scope.originCities) q = q.in("destination_city_id", scope.originCities);
    q = filter === "active" ? q.not("status", "in", "(delivered,cancelled)") : q.eq("status", filter);
    rows = (await q).data ?? [];
    let c = adminDb().from("buy_ship_requests").select("status").not("status", "in", "(delivered,cancelled)").limit(2000);
    if (scope.originCities) c = c.in("destination_city_id", scope.originCities);
    for (const r of (await c).data ?? []) counts.set(r.status, (counts.get(r.status) ?? 0) + 1);
  }
  const tabs = ["active", ...BUY_SHIP_STATUSES];
  return (
    <BizPage icon={ShoppingBag} eyebrow="Operations" title="Buy & Ship" description="Quote new requests, buy paid ones, and move each to delivery. Oldest first, so nothing waits too long.">
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t}
            href={t === "active" ? "/admin/buy-and-ship" : `/admin/buy-and-ship?status=${t}`}
            aria-current={filter === t ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${filter === t ? "border-blue-700 bg-blue-700 text-white" : "bg-card"}`}
          >
            {t === "active" ? "All open" : BUY_SHIP_STATUS_META[t as keyof typeof BUY_SHIP_STATUS_META].label}
            {counts.get(t) ? ` (${counts.get(t)})` : ""}
          </Link>
        ))}
      </nav>
      <Panel>
        {rows.length ? (
          <ul className="divide-y">
            {rows.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/buy-and-ship/${r.id}`} className="flex flex-wrap items-center gap-3 py-3 text-sm hover:bg-slate-50/60">
                  <span className="font-mono font-semibold">{r.reference}</span>
                  <span className="text-muted-foreground">{new Date(r.created_at).toLocaleDateString("en-GB")}</span>
                  <span className="text-muted-foreground">to {r.destination_city_id}</span>
                  <span className="ml-auto font-mono">{r.total_minor ? formatMoney(Number(r.total_minor), r.currency as "NGN" | "GHS") : "Needs quote"}</span>
                  <BuyShipChip status={r.status} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing here right now.</p>
        )}
      </Panel>
    </BizPage>
  );
}
