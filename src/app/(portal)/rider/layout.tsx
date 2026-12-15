import { PortalLayout } from "@/components/portal/portal-layout";
import { OutboxStatus } from "@/components/rider/outbox-status";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <PortalLayout portal="rider">
      <div className="mb-5">
        <OutboxStatus />
      </div>
      {children}
    </PortalLayout>
  );
}
