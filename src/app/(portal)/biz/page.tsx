import type { Metadata } from "next";
import { PackagePlus, Upload, Wallet } from "lucide-react";

import { PortalHome } from "@/components/portal/portal-home";

export const metadata: Metadata = { title: "Business dashboard" };

export default function BusinessHome() {
  return (
    <PortalHome
      greeting="Business dashboard"
      intro="Book in bulk, pay from your business wallet and track every order."
      actions={[
        {
          href: "/biz/shipments/new",
          label: "New shipment",
          description: "Book a single delivery.",
          icon: PackagePlus,
        },
        {
          href: "/biz/bulk",
          label: "Bulk upload",
          description: "Book many orders from a CSV or Excel file.",
          icon: Upload,
        },
        { href: "/biz/wallet", label: "Business wallet", description: "Top up and see your balance.", icon: Wallet },
      ]}
      empty={{
        variant: "biz-no-shipments",
        title: "No business shipments yet",
        description: "Your shipments, spend and delivery performance will show here once you start shipping.",
        cta: { href: "/biz/shipments/new", label: "Create a shipment" },
      }}
    />
  );
}
