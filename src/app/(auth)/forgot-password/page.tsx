import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound } from "lucide-react";

import { AuthCard } from "@/components/auth/auth-card";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = {
  title: "Reset your password",
  description: "Get a secure link to choose a new password for your JMS account.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      icon={<KeyRound />}
      eyebrow="Account help"
      title="Forgot your password?"
      description="Enter the email on your account and we'll send a secure link to choose a new password."
      footer={
        <p>
          Remembered it?{" "}
          <Link href="/login" className="font-semibold text-highlight transition-colors hover:text-slate-900">
            Back to sign in
          </Link>
          <span className="mt-2 block">
            Signed up with your phone only? Use “Use phone instead” on the{" "}
            <Link href="/login" className="font-medium text-slate-900 transition-colors hover:text-blue-700">
              sign-in page
            </Link>
            .
          </span>
        </p>
      }
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
