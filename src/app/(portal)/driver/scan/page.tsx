import type { Metadata } from "next";
import { ScanLine } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { BoardingScanner } from "@/components/transport/boarding-scanner";
import { tripTime } from "@/components/transport/format";
import { driverFor, signedInUser } from "@/server/transport/context";
import { driverTrips } from "@/server/transport/driver-queries";

export const metadata: Metadata = { title: "Board passengers" };

export default async function Page() {
  const user = await signedInUser();
  const driver = user ? await driverFor(user.id) : null;
  const trips = driver
    ? (await driverTrips(driver.id, { open: true })).filter(
        (t) => new Date(t.departure_at).getTime() < Date.now() + 24 * 3600_000,
      )
    : [];
  return (
    <BizPage
      icon={ScanLine}
      eyebrow="Boarding"
      title="Scan tickets"
      description="Scan each passenger's QR code. With no signal, tickets are checked against the saved manifest and synced later."
    >
      <Panel>
        <BoardingScanner
          trips={trips.map((t) => ({
            id: t.id,
            label: `${tripTime(t.departure_at)} · ${t.reference} · ${t.transport_routes.destination.name}`,
          }))}
        />
      </Panel>
    </BizPage>
  );
}
