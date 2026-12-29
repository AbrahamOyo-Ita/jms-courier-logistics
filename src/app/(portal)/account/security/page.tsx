import type { Metadata } from "next";
import { Suspense } from "react";
import { KeyRound } from "lucide-react";

import { isStaff } from "@/lib/auth/access";
import { getPortalSession } from "@/server/auth/session";
import { authConfigured } from "@/server/auth/availability";
import { ChangePasswordForm } from "@/components/security/change-password-form";
import { SectionCard } from "@/components/security/section-card";
import {
  ActivitySection,
  SectionSkeleton,
  SessionsSection,
  TwoFactorSection,
  type SecurityMode,
} from "@/components/security/security-sections";

export const metadata: Metadata = { title: "Security" };

export default async function SecurityPage() {
  const session = await getPortalSession();
  const live = session.kind === "user" && authConfigured();
  const mode: SecurityMode = live ? "live" : "unavailable";
  const staff = isStaff(session.ctx);
  const email = session.kind === "anonymous" ? null : session.user.email;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl font-bold tracking-tight md:text-3xl">Account security</h2>
        <p className="text-muted-foreground">
          Your password, two-factor authentication, signed-in devices and recent activity
          {email ? (
            <>
              {" "}
              for <span className="font-medium text-foreground">{email}</span>
            </>
          ) : null}
          .
        </p>
      </div>

      <SectionCard
        id="password"
        icon={<KeyRound />}
        title="Password"
        description="Changing it signs you out of every other device."
      >
        <ChangePasswordForm email={email} />
      </SectionCard>

      <Suspense fallback={<SectionSkeleton label="Loading two-factor settings" />}>
        <TwoFactorSection mode={mode} staff={staff} />
      </Suspense>
      <Suspense fallback={<SectionSkeleton label="Loading signed-in devices" />}>
        <SessionsSection mode={mode} />
      </Suspense>
      <Suspense fallback={<SectionSkeleton label="Loading sign-in activity" />}>
        <ActivitySection mode={mode} userId={session.kind === "user" ? session.user.id : null} />
      </Suspense>
    </div>
  );
}
