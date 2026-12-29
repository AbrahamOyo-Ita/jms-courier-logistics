import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";

import { safeNext } from "@/lib/auth/access";
import { TotpEnrolment } from "@/components/security/totp-enrolment";

export const metadata: Metadata = { title: "Set up two-factor authentication" };

export default async function TwoFactorSetupPage({
  searchParams,
}: {
  searchParams: Promise<{ required?: string; next?: string }>;
}) {
  const sp = await searchParams;
  const required = sp.required === "1";
  const next = safeNext(sp.next);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      {!required ? (
        <Link
          href="/account/security"
          className="inline-flex w-fit items-center gap-2 rounded-full text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" aria-hidden /> Back to security
        </Link>
      ) : null}
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl font-bold tracking-tight md:text-3xl">Two-factor authentication</h2>
        <p className="text-muted-foreground">
          Protect your account with a 6-digit code from an authenticator app, as well as your password.
        </p>
      </div>
      {required ? (
        <div role="note" className="flex gap-3 rounded-3xl bg-navy-900 p-5 text-white">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-gold-400" aria-hidden />
          <div className="flex flex-col gap-1 text-sm">
            <p className="font-display text-base font-bold">Required for JMS staff</p>
            <p className="text-white/80">
              Staff accounts can see customer and partner data, so two-factor authentication is required before you can
              continue. It takes about two minutes.
            </p>
          </div>
        </div>
      ) : null}
      <div className="rounded-3xl border bg-card p-5 shadow-soft md:p-7">
        <TotpEnrolment required={required} next={next} />
      </div>
      <p className="text-xs text-muted-foreground">
        Lost your phone later? {required ? "Ask a JMS super admin to reset your two-factor." : "Contact JMS support."}{" "}
        Codes change every 30 seconds and work offline.
      </p>
    </div>
  );
}
