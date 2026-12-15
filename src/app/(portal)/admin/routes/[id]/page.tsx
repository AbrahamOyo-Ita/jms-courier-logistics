import { notFound } from "next/navigation";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { RouteDetailEditor, type RateRow, type RouteDetail } from "@/components/admin/route-detail-editor";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireStaffPage(["super_admin", "country_admin", "operations_manager"]);
  if (session.kind !== "user" || !adminConfigured()) notFound();
  const id = (await params).id;
  const scope = await getAdminScope();
  const db = adminDb();
  const { data: route } = await db.from("routes").select("id,origin_city_id,destination_city_id,service_tier,is_active,transit_days_min,transit_days_max,requires_customs,notes").eq("id",id).maybeSingle();
  if (!route || !scope.available || (scope.originCities && !scope.originCities.includes(route.origin_city_id))) notFound();
  const [cardsResult, citiesResult] = await Promise.all([
    db.from("rate_cards").select("id,version,currency,basis,base_rate,per_unit_rate,route_rate_multiplier_bps,volumetric_divisor,fuel_surcharge_bps,customs_handling_fee,margin_bps,min_charge,effective_from,effective_to,is_published,placeholder").eq("route_id",id).order("version",{ascending:false}),
    db.from("cities").select("id,name,country_code,countries(currency)").in("id",[route.origin_city_id,route.destination_city_id]),
  ]);
  if (cardsResult.error || citiesResult.error) throw new Error("Unable to load route pricing.");
  const origin = citiesResult.data?.find(c=>c.id===route.origin_city_id);
  const destination = citiesResult.data?.find(c=>c.id===route.destination_city_id);
  const currency = (origin?.countries as unknown as { currency: "NGN" | "GHS" } | undefined)?.currency;
  if (!origin || !destination || !currency) notFound();
  return <RouteDetailEditor route={route as RouteDetail} originName={origin.name} destinationName={destination.name}
    currency={currency} cards={(cardsResult.data ?? []) as RateRow[]} />;
}
