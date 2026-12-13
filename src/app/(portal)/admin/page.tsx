import type { Metadata } from "next";
import { AlertTriangle, Package, Warehouse } from "lucide-react";

import { PortalHome } from "@/components/portal/portal-home";

export const metadata: Metadata = { title: "Admin dashboard" };

export default function AdminHome() {
  return (
    <PortalHome
      greeting="Operations overview"
      intro="Bookings, revenue, exceptions and approvals across your scope."
      actions={[
        {
          href: "/admin/shipments",
          label: "Shipments",
          description: "Search and manage all shipments.",
          icon: Package,
        },
        {
          href: "/admin/hub",
          label: "Hub operations",
          description: "Check-in, weigh, sort and dispatch.",
          icon: Warehouse,
        },
        {
          href: "/admin/exceptions",
          label: "Exceptions",
          description: "Holds, failed attempts and SLA breaches.",
          icon: AlertTriangle,
        },
      ]}
      empty={{
        variant: "admin-no-exceptions",
        title: "No activity yet",
        description: "Dashboard figures appear once bookings start flowing. Nothing here is estimated or sample data.",
      }}
    />
  );
}
