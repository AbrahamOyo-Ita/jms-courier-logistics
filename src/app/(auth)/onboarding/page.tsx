import type { Metadata } from "next";
import Link from "next/link";

import { homePath, postLoginPath } from "@/lib/auth/access";
import { SIGNUP_COUNTRIES } from "@/lib/auth/schemas";
import { mergeNotificationPrefs, onboardingFinishPath } from "@/lib/auth-flows/flows";
import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";
import { AuthCard } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { OnboardingWizard, type OnboardingProfile } from "./onboarding-wizard";

export const metadata: Metadata = {
  title: "Set up your account",
  description: "Save your first address, choose how we keep you updated and install the JMS app.",
};

export default async function OnboardingPage() {
  const session = await getPortalSession();
  if (session.kind === "anonymous") {
    return (
      <AuthCard
        title="Sign in to set up your account"
        description="Your session has ended. Sign in and we'll bring you back here."
      >
        <Button asChild size="lg" arrow className="w-full justify-between pl-6">
          <Link href="/login?next=%2Fonboarding">Sign in</Link>
        </Button>
      </AuthCard>
    );
  }

  const profile: OnboardingProfile = {
    name: session.user.name?.startsWith("Dev preview") ? "" : (session.user.name ?? ""),
    phone: session.user.phone ?? "",
    countryCode: "NG",
    city: "",
    prefs: mergeNotificationPrefs(null),
    phoneVerified: false,
  };
  if (session.kind === "user") {
    const db = await userDb();
    const { data } = await db
      .from("profiles")
      .select("full_name, phone, phone_verified_at, country_code, city, notification_prefs")
      .eq("id", session.user.id)
      .maybeSingle();
    const p = data as {
      full_name: string;
      phone: string | null;
      phone_verified_at: string | null;
      country_code: string | null;
      city: string | null;
      notification_prefs: unknown;
    } | null;
    if (p) {
      profile.name = p.full_name || profile.name;
      profile.phone = p.phone ?? profile.phone;
      profile.phoneVerified = Boolean(p.phone_verified_at);
      if (p.country_code && (SIGNUP_COUNTRIES as readonly string[]).includes(p.country_code))
        profile.countryCode = p.country_code;
      profile.city = p.city ?? "";
      profile.prefs = mergeNotificationPrefs(p.notification_prefs);
    }
  }

  const ctx = session.ctx;
  const merchant = ctx.roles.includes("merchant_owner") || ctx.roles.includes("merchant_staff");
  const finishPath = onboardingFinishPath(postLoginPath(ctx, { onboarded: true }), ctx.approvals.merchant);

  return (
    <AuthCard
      wide
      eyebrow="Welcome to JMS"
      title={profile.name ? `Let's get you set up, ${profile.name.split(" ")[0]}` : "Let's get you set up"}
      description="Set up the essentials for smoother shipping. You can come back to anything you skip."
    >
      <OnboardingWizard
        profile={profile}
        merchant={merchant}
        merchantVerified={ctx.approvals.merchant === "approved"}
        fallbackPath={finishPath || homePath(ctx)}
      />
    </AuthCard>
  );
}
