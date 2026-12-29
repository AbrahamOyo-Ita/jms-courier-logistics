import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";

import { needsMfa, postLoginPath, safeNext } from "@/lib/auth/access";
import { authConfigured } from "@/server/auth/availability";
import { getPortalSession } from "@/server/auth/session";
import { AuthCard } from "@/components/auth/auth-card";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { LoginTwoFactorForm } from "@/components/security/login-two-factor-form";

export const metadata: Metadata = { title: "Two-factor verification", robots: { index: false, follow: false } };

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Second sign-in step for accounts with an authenticator app (required for staff:
 * needsMfa(ctx) === "verify"). The middleware sends signed-out visitors to /login and
 * users without a factor home.
 */
export default async function LoginTwoFactorPage({ searchParams }: { searchParams: Search }) {
  const next = safeNext(one((await searchParams).next));
  const session = await getPortalSession();
  if (session.kind === "anonymous") redirect(`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  // Already verified in this session: carry on.
  if (session.kind === "user" && session.ctx.mfaEnrolled && session.ctx.aal === "aal2") {
    redirect(postLoginPath(session.ctx, { next }));
  }
  const staff = needsMfa(session.ctx) !== null;

  return (
    <AuthCard
      icon={<ShieldCheck />}
      eyebrow="Two-step sign-in"
      title="Enter your 6-digit code"
      description={
        staff
          ? "JMS staff accounts use two-factor authentication. Open your authenticator app and enter the code shown for JMS."
          : "Your account uses two-factor authentication. Open your authenticator app and enter the code shown for JMS."
      }
      footer={
        <div className="flex flex-col gap-3">
          <p>
            Lost access to your authenticator app?{" "}
            {staff
              ? "Ask a JMS super admin to reset two-factor for your account."
              : "Contact JMS support from the Help centre."}
          </p>
          <div>
            <SignOutButton variant="ghost" size="sm">
              Use a different account
            </SignOutButton>
          </div>
        </div>
      }
    >
      {!authConfigured() ? (
        <p
          role="note"
          className="rounded-2xl border border-blue-500/25 bg-accent px-4 py-3 text-sm text-accent-foreground"
        >
          Preview: accounts aren&apos;t connected on this site yet, so codes can&apos;t be checked. The form still
          validates.
        </p>
      ) : null}
      <LoginTwoFactorForm next={next} />
    </AuthCard>
  );
}
