import type { Metadata } from "next";
import { Receipt, Route, ScanLine } from "lucide-react";

import { PortalHome } from "@/components/portal/portal-home";

export const metadata: Metadata = { title: "Job board" };

export default function PartnerHome() {
  return (
    <PortalHome
      greeting="Partner job board"
      intro="Trunk contracts offered to your company, handovers and settlements."
      actions={[
        {
          href: "/partner/handover",
          label: "Handover scan",
          description: "Batch-scan parcels at handover.",
          icon: ScanLine,
        },
        {
          href: "/partner/routes",
          label: "Routes & service areas",
          description: "Where your company operates.",
          icon: Route,
        },
        { href: "/partner/settlements", label: "Settlements", description: "Payouts and statements.", icon: Receipt },
      ]}
      empty={{
        variant: "partner-no-contracts",
        title: "No open jobs",
        description: "Trunk jobs on your assigned routes will appear here for you to accept or decline.",
      }}
    />
  );
}
