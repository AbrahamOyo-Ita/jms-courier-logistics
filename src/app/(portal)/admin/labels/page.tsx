import { TicketMaker } from "@/components/admin/ticket-maker";
import { LABEL_ROLES } from "@/lib/auth/roles";
import { CITIES } from "@/lib/network/seed";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { getAdminScope } from "@/server/admin/operations";
import { getNetwork } from "@/server/network/repository";
import { getCounterMethods } from "@/server/payments/counter";

export const metadata = { title: "Shipping tickets" };

export default async function Page() {
  const session = await requireStaffPage(LABEL_ROLES);
  const live = session.kind === "user";
  const [network, scope, methods] = await Promise.all([
    getNetwork(),
    getAdminScope(),
    live ? getCounterMethods() : null,
  ]);
  const routes = network.routes.map(({ originCityId, destinationCityId }) => ({ originCityId, destinationCityId }));
  const mine = live ? scope.originCities : null;
  const origins = [...new Set(routes.map((r) => r.originCityId))].filter((id) => !mine || mine.includes(id));
  return (
    <TicketMaker
      cities={[...new Set(CITIES.map((c) => c.name))].sort()}
      walkIn={{
        cities: network.cities.map(({ id, name, countryCode }) => ({ id, name, countryCode })),
        routes,
        origins,
        methods,
      }}
    />
  );
}
