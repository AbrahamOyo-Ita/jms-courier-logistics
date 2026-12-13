import type { Metadata } from "next";
import { MapPin, PackagePlus, Search } from "lucide-react";

import { PortalHome } from "@/components/portal/portal-home";

export const metadata: Metadata = { title: "Home" };

export default function CustomerHome() {
  return (
    <PortalHome
      greeting="Welcome to JMS"
      intro="Send parcels locally, across Nigeria and abroad, and follow every step."
      actions={[
        {
          href: "/app/ship/new",
          label: "Send a package",
          description: "Get a price and book a pickup or drop-off.",
          icon: PackagePlus,
        },
        { href: "/track", label: "Track a parcel", description: "Enter a JMS tracking ID.", icon: Search },
        {
          href: "/app/addresses",
          label: "Saved addresses",
          description: "Keep pickup and delivery addresses handy.",
          icon: MapPin,
        },
      ]}
      empty={{
        variant: "no-shipments",
        title: "No shipments yet",
        description: "When you book a delivery it will appear here with live tracking.",
        cta: { href: "/app/ship/new", label: "Send a package" },
      }}
    />
  );
}
