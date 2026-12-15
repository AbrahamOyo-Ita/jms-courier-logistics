import type { Metadata } from "next";
import { BadgeCheck, Bell, LifeBuoy, MapPin, Shield, ShieldCheck } from "lucide-react";

import { AccountOverview } from "@/components/portal/account-overview";
import { getPortalSession } from "@/server/auth/session";

export const metadata: Metadata = { title: "Account" };

export default async function Page() {
  const session = await getPortalSession();
  const user = session.kind === "anonymous" ? null : session.user;
  return (
    <AccountOverview
      title="Your account"
      details={[
        { label: "Name", value: user?.name || "Not set" },
        { label: "Email", value: user?.email || "Not set" },
        { label: "Phone", value: user?.phone || "Not set" },
      ]}
      links={[
        { href: "/account/security", label: "Sign-in and security", description: "Password, two-step verification and signed-in devices.", icon: Shield },
        { href: "/app/identity", label: "Identity check", description: "Verify your ID once for high-value international shipments.", icon: BadgeCheck },
        { href: "/app/claims", label: "Claims", description: "Damaged, lost or delayed shipments.", icon: ShieldCheck },
        { href: "/app/notifications", label: "Notifications", description: "Your alerts and push notifications on this device.", icon: Bell },
        { href: "/app/addresses", label: "Address book", description: "Saved pickup and delivery addresses.", icon: MapPin },
        { href: "/app/support", label: "Help and support", description: "Contact JMS and see your support requests.", icon: LifeBuoy },
      ]}
    />
  );
}
