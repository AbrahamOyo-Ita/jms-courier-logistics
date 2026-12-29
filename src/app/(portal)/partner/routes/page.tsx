import { MapPinned, Route } from "lucide-react";
import { getPartnerOrganization } from "@/server/phase6/partner";
import { adminDb, userDb } from "@/server/db";

export default async function Page() {
  const org = await getPartnerOrganization();
  let routes: {
    id: string;
    origin_city_id: string;
    destination_city_id: string;
    service_tier: string;
    transit_days_min: number;
    transit_days_max: number;
  }[] = [];
  let areas: string[] = [];
  if (org) {
    const db = adminDb();
    const { data: assignments } = await db.from("route_partners").select("route_id").eq("organization_id", org.id);
    const ids = (assignments ?? []).map((a) => a.route_id);
    const { data } = ids.length
      ? await db
          .from("routes")
          .select("id,origin_city_id,destination_city_id,service_tier,transit_days_min,transit_days_max")
          .in("id", ids)
          .eq("is_active", true)
      : { data: [] };
    routes = data ?? [];
    const { data: application } = await (
      await userDb()
    )
      .from("partner_applications")
      .select("service_areas")
      .eq("organization_id", org.id)
      .maybeSingle();
    areas = application?.service_areas ?? [];
  }
  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <header className="rounded-[28px] bg-[#071c45] p-7 text-white">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]">
          <Route className="size-6" />
        </span>
        <h2 className="font-display text-3xl font-bold">Routes and service areas</h2>
        <p className="mt-2 text-sm text-[#c2d0ed]">Active JMS corridors assigned to {org?.name ?? "your company"}.</p>
      </header>
      <section className="rounded-[24px] border bg-card p-5">
        <h3 className="font-display text-lg font-bold">Assigned routes</h3>
        <div className="mt-3 divide-y">
          {routes.map((route) => (
            <div key={route.id} className="flex flex-wrap items-center gap-3 py-4">
              <MapPinned className="size-5 text-blue-700 dark:text-highlight" />
              <span className="min-w-0 flex-1">
                <strong className="block text-sm">
                  {route.origin_city_id} → {route.destination_city_id}
                </strong>
                <span className="text-xs text-muted-foreground capitalize">
                  {route.service_tier.replaceAll("_", " ")}
                </span>
              </span>
              <span className="rounded-full bg-muted px-3 py-1 text-xs">
                {route.transit_days_min}–{route.transit_days_max} days
              </span>
            </div>
          ))}
          {routes.length === 0 && (
            <p className="py-6 text-sm text-muted-foreground">
              No active routes are assigned yet. JMS operations manages route assignments.
            </p>
          )}
        </div>
      </section>
      <section className="rounded-[24px] border bg-card p-5">
        <h3 className="font-display text-lg font-bold">Application service areas</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {areas.map((area) => (
            <span key={area} className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
              {area}
            </span>
          ))}
          {areas.length === 0 && (
            <p className="text-sm text-muted-foreground">No service areas listed on the approved application.</p>
          )}
        </div>
      </section>
    </div>
  );
}
