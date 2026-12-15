import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { PayoutQueue, type PayoutQueueRow } from "@/components/admin/payout-queue";

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "finance_officer"]);
  const scope = await getAdminScope();
  let rows: PayoutQueueRow[] = [];
  if (session.kind === "user" && adminConfigured() && scope.available && scope.originCities?.length !== 0) {
    const db = adminDb();
    const { data, error } = await db
      .from("partner_payout_requests")
      .select("id,rider_id,partner_org_id,amount_minor,currency,status,created_at,provider_reference,last_error")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error("Unable to load payout requests.");
    const riderIds = [...new Set((data ?? []).map((row) => row.rider_id).filter((id): id is string => !!id))];
    const orgIds = [...new Set((data ?? []).map((row) => row.partner_org_id).filter((id): id is string => !!id))];
    const [riders, orgs] = await Promise.all([
      riderIds.length
        ? db.from("rider_applications").select("user_id,service_city_id,payout_account_name").in("user_id", riderIds)
        : Promise.resolve({ data: [] }),
      orgIds.length
        ? db.from("organizations").select("id,name,country_code").in("id", orgIds)
        : Promise.resolve({ data: [] }),
    ]);
    const riderMap = new Map((riders.data ?? []).map((rider) => [rider.user_id, rider]));
    const orgMap = new Map((orgs.data ?? []).map((org) => [org.id, org]));
    let countries = new Set<string>();
    if (scope.originCities) {
      const { data: cities } = await db.from("cities").select("country_code").in("id", scope.originCities);
      countries = new Set((cities ?? []).map((city) => city.country_code));
    }
    rows = (data ?? [])
      .filter(
        (row) =>
          scope.originCities === null ||
          (row.rider_id && scope.originCities!.includes(riderMap.get(row.rider_id)?.service_city_id ?? "")) ||
          (row.partner_org_id && countries.has(orgMap.get(row.partner_org_id)?.country_code ?? "")),
      )
      .map((row) => ({
        ...row,
        beneficiary: row.rider_id
          ? (riderMap.get(row.rider_id)?.payout_account_name ?? "Rider")
          : (orgMap.get(row.partner_org_id ?? "")?.name ?? "Partner company"),
      }));
  }
  return <PayoutQueue rows={rows} />;
}
