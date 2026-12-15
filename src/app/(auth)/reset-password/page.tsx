import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, LinkIcon, UsersRound } from "lucide-react";

import { safeNext } from "@/lib/auth/access";
import { getPortalSession } from "@/server/auth/session";
import { AuthCard } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Set a new password for your JMS account.",
};

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function ResetPasswordPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const invite = one(sp.invite) === "1";
  const next = safeNext(one(sp.next));
  const session = await getPortalSession();

  // The recovery or invite link signs the person in. Without a session the link has
  // expired, was already used, or was opened in another browser.
  if (session.kind === "anonymous") {
    return (
      <AuthCard
        icon={<LinkIcon />}
        title={invite ? "This invite link has expired" : "This reset link has expired"}
        description={
          invite
            ? "Invite links work once and expire after a few days. Ask the JMS administrator who invited you to send a new one."
            : "Reset links work once and expire soon, for your safety. Request a new one and open it in this browser."
        }
      >
        {invite ? (
          <Button asChild size="lg" variant="outline" className="w-full">
            <Link href="/login">Go to sign in</Link>
          </Button>
        ) : (
          <Button asChild size="lg" arrow className="w-full justify-between pl-6">
            <Link href="/forgot-password">Send a new reset link</Link>
          </Button>
        )}
      </AuthCard>
    );
  }

  return (
    <AuthCard
      icon={invite ? <UsersRound /> : <KeyRound />}
      eyebrow={invite ? "Staff invitation" : "Account help"}
      title={invite ? "Set your password to join the JMS team" : "Choose a new password"}
      description={
        invite
          ? "Create a strong password for your staff account. Next you'll set up two-factor sign-in, which every JMS staff account needs."
          : "Pick something strong that you don't use anywhere else. You'll stay signed in on this device."
      }
    >
      <ResetPasswordForm invite={invite} next={next} email={session.user.email} name={session.user.name} />
    </AuthCard>
  );
}
