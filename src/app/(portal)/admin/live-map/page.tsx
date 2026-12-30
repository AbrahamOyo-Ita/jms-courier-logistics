import { LiveMapEditor } from "@/components/admin/live-map-editor";
import { mapCountries, mapStates } from "@/lib/network/map-regions";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { getLiveMapConfig, getMapNetwork } from "@/server/network/repository";

export const metadata = { title: "Live map" };

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "country_admin"]);
  const [network, config] = await Promise.all([getMapNetwork(), getLiveMapConfig()]);
  return (
    <LiveMapEditor
      network={network}
      initial={config}
      countries={mapCountries()}
      states={mapStates()}
      preview={!(session.kind === "user" && adminConfigured())}
    />
  );
}
