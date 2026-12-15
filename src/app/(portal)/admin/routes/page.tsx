import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { CITIES, ROUTES } from "@/lib/network/seed";
import { RouteList, type RouteRow } from "@/components/admin/route-list";

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "country_admin", "operations_manager"]);
  const scope = await getAdminScope();
  const live = session.kind === "user" && adminConfigured();
  let cities = CITIES.map(c => ({ id: c.id, name: c.name, country_code: c.countryCode }));
  let rows: RouteRow[] = ROUTES.map(r => ({ id: r.id, origin_city_id: r.originCityId,
    destination_city_id: r.destinationCityId, service_tier: r.tier, is_active: r.isActive,
    transit_days_min: r.transitDaysMin, transit_days_max: r.transitDaysMax, requires_customs: r.requiresCustoms }));
  if (live) {
    const db = adminDb();
    const [routeResult, cityResult] = await Promise.all([
      db.from("routes").select("id,origin_city_id,destination_city_id,service_tier,is_active,transit_days_min,transit_days_max,requires_customs").order("origin_city_id").limit(1000),
      db.from("cities").select("id,name,country_code").order("name"),
    ]);
    if (routeResult.error || cityResult.error) throw new Error("Unable to load routes.");
    rows = routeResult.data ?? [];
    cities = cityResult.data ?? [];
  }
  if (scope.available && scope.originCities) rows = rows.filter(r => scope.originCities!.includes(r.origin_city_id));
  return <RouteList rows={rows} cities={cities} preview={!live} />;
}
