import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Smartphone } from "lucide-react";

import { postLoginPath, safeNext } from "@/lib/auth/access";
import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";
import { AuthCard } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { VerifyPhoneForm } from "./verify-phone-form";

export const metadata: Metadata = {
  title: "Verify your phone",
  description: "Confirm your mobile number with a one-time code.",
};

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function VerifyPhonePage({ searchParams }: { searchParams: Search }) {
  const next = safeNext(one((await searchParams).next));
  const session = await getPortalSession();

  if (session.kind === "anonymous") {
    return (
      <AuthCard
        icon={<Smartphone />}
        title="Sign in to verify your phone"
        description="Your session has ended. Sign in and we'll bring you back here."
      >
        <Button asChild size="lg" arrow className="w-full justify-between pl-6">
          <Link href={`/login?next=${encodeURIComponent(next ? `/verify-phone?next=${next}` : "/verify-phone")}`}>
            Sign in
          </Link>
        </Button>
      </AuthCard>
    );
  }

  let phone: string | null = session.user.phone;
  let verified = false;
  let onboarded: boolean | undefined;
  if (session.kind === "user") {
    const db = await userDb();
    const { data } = await db
      .from("profiles")
      .select("phone, phone_verified_at, onboarded_at")
      .eq("id", session.user.id)
      .maybeSingle();
    const p = data as { phone: string | null; phone_verified_at: string | null; onboarded_at: string | null } | null;
    phone = p?.phone ?? phone;
    verified = Boolean(p?.phone_verified_at);
    onboarded = p ? Boolean(p.onboarded_at) : undefined;
  }

  if (verified) {
    const to = postLoginPath(session.ctx, { next, phoneVerified: true, onboarded });
    return (
      <AuthCard
        icon={<BadgeCheck />}
        eyebrow="All set"
        title="Your phone is verified"
        description={
          <>
            <span className="font-mono text-slate-900">{phone}</span> is confirmed on your account. You&apos;ll get
            delivery updates and sign-in codes there.
          </>
        }
      >
        <Button asChild size="lg" arrow className="w-full justify-between pl-6">
          <Link href={to}>Continue</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      icon={<Smartphone />}
      eyebrow="Secure your account"
      title="Verify your phone"
      description="We'll text you a 6-digit code. Verified numbers get delivery updates, delivery codes and can sign in without a password."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>Not you?</p>
          <SignOutButton size="sm" variant="ghost" />
        </div>
      }
    >
      <VerifyPhoneForm initialPhone={phone} next={next} />
    </AuthCard>
  );
}
