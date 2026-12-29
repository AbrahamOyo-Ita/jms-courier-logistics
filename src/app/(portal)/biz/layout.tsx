import { getPortalSession } from "@/server/auth/session";
import { BizVerificationBanner } from "@/components/applications/biz-verification-banner";
import { PortalLayout } from "@/components/portal/portal-layout";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const session = await getPortalSession();
  return (
    <PortalLayout portal="biz">
      {session.ctx.roles.some((r) => r === "merchant_owner" || r === "merchant_staff") ? (
        <BizVerificationBanner status={session.ctx.approvals.merchant} />
      ) : null}
      {children}
    </PortalLayout>
  );
}
