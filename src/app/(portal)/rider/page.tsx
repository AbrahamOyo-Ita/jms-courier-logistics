import type { Metadata } from "next";
import { ScanLine, Wallet } from "lucide-react";

import { PortalHome } from "@/components/portal/portal-home";

export const metadata: Metadata = { title: "Jobs" };

export default function RiderHome() {
  return (
    <PortalHome
      greeting="Your jobs"
      intro="New delivery jobs appear here. Keep JMS open while you are on a delivery so customers can follow you."
      actions={[
        {
          href: "/rider/scan",
          label: "Scan a parcel",
          description: "Scan the QR code on a JMS label.",
          icon: ScanLine,
        },
        { href: "/rider/earnings", label: "Earnings", description: "Your commission and withdrawals.", icon: Wallet },
      ]}
      empty={{
        variant: "rider-no-jobs",
        title: "No jobs right now",
        description: "Jobs are offered to approved riders in your service city. We'll alert you when one arrives.",
      }}
    />
  );
}
