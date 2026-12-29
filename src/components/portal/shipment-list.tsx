import Link from "next/link";
import { Package, Search } from "lucide-react";

import { isShipmentStatus } from "@/lib/tracking/statuses";
import { StatusPill } from "@/components/ui/status-pill";
import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";

export async function ShipmentList({
  basePath,
  heading,
  organizationId,
}: {
  basePath: string;
  heading: string;
  /** Business portal: only this business's shipments, not the member's personal ones. */
  organizationId?: string | null;
}) {
  const session = await getPortalSession();
  let rows: {
    id: string;
    tracking_id: string;
    status: string;
    origin_city_id: string;
    destination_city_id: string;
    created_at: string;
  }[] = [];
  let failed = false;
  if (session.kind === "user") {
    const db = await userDb();
    let query = db
      .from("shipments")
      .select("id,tracking_id,status,origin_city_id,destination_city_id,created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (organizationId) query = query.eq("organization_id", organizationId);
    else if (organizationId === null) query = query.is("organization_id", null);
    const { data, error } = await query;
    rows = data ?? [];
    failed = !!error;
  }
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <p className="text-xs font-bold tracking-widest text-blue-700 dark:text-highlight uppercase">Follow every step</p>
        <h2 className="mt-1 font-display text-3xl font-bold">{heading}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Your active and past deliveries, with the latest recorded status.
        </p>
      </header>
      {failed ? (
        <div role="alert" className="rounded-[24px] border bg-card p-8 text-center">
          <h3 className="font-display font-bold">Shipments are unavailable</h3>
          <p className="mt-1 text-sm text-muted-foreground">Please try again shortly.</p>
        </div>
      ) : rows.length ? (
        <ul className="grid gap-3">
          {rows.map((s) => (
            <li key={s.id}>
              <Link
                href={`${basePath}/shipments/${s.id}`}
                className="group flex flex-wrap items-center gap-4 rounded-[22px] border bg-card p-5 shadow-sm transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-700/10 text-blue-700 dark:text-highlight">
                  <Package className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-mono text-sm font-bold break-all group-hover:text-blue-700">
                    {s.tracking_id}
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {s.origin_city_id} → {s.destination_city_id}
                  </span>
                </span>
                {isShipmentStatus(s.status) ? <StatusPill status={s.status} /> : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-[24px] border bg-card px-6 py-14 text-center">
          <Package className="mx-auto size-10 text-muted-foreground" aria-hidden />
          <h3 className="mt-3 font-display text-lg font-bold">No shipments yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">Booked shipments will appear here automatically.</p>
          <Link
            href="/track"
            className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 dark:text-highlight hover:underline"
          >
            <Search className="size-4" /> Track by ID
          </Link>
        </div>
      )}
    </div>
  );
}
