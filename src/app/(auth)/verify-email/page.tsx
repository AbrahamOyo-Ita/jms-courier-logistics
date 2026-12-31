import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";

import { safeNext } from "@/lib/auth/access";
import { email as emailSchema } from "@/lib/auth/schemas";
import { getPortalSession } from "@/server/auth/session";
import { AuthCard } from "@/components/auth/auth-card";
import { VerifyEmailActions } from "./verify-email-actions";

export const metadata: Metadata = {
  title: "Check your inbox",
  description: "Confirm your email address to activate your JMS account.",
};

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const TIPS = [
  "The email comes from JMS Courier & Logistics. Open the link on this device if you can.",
  "Not there after a minute? Check your spam, junk or promotions folder.",
  "Typed the wrong email? Sign up again with the right one.",
  "Links expire after a while for your safety. If yours has, send a new one below.",
];

export default async function VerifyEmailPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const fromQuery = emailSchema.safeParse(one(sp.email) ?? "");
  // Signed in but unconfirmed (sent here by the access rules): use the session email.
  const session = fromQuery.success ? null : await getPortalSession();
  const email = fromQuery.success ? fromQuery.data : session?.kind === "user" ? session.user.email : null;
  const next = safeNext(one(sp.next));

  return (
    <AuthCard
      icon={<MailCheck />}
      eyebrow="One more step"
      title="Check your inbox"
      description={
        email ? (
          <>
            We&apos;ve sent a confirmation link to{" "}
            <strong className="font-semibold break-all text-slate-900">{email}</strong>. Open it to activate your
            account.
          </>
        ) : (
          "We've sent you a confirmation link. Open it to activate your account."
        )
      }
      footer={
        <p>
          Wrong email?{" "}
          <Link href="/signup" className="font-semibold text-highlight transition-colors hover:text-slate-900">
            Start again
          </Link>{" "}
          · Already confirmed?{" "}
          <Link href="/login" className="font-semibold text-highlight transition-colors hover:text-slate-900">
            Sign in
          </Link>
        </p>
      }
    >
      {email ? (
        <VerifyEmailActions email={email} next={next} />
      ) : (
        <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
          To get a new link,{" "}
          <Link href="/login" className="font-medium text-blue-700 underline underline-offset-4 dark:text-highlight">
            sign in
          </Link>{" "}
          with your email and password and choose “Resend confirmation email”.
        </p>
      )}
      <section aria-labelledby="email-tips" className="flex flex-col gap-3">
        <h2 id="email-tips" className="text-sm font-semibold text-slate-900">
          Can&apos;t find it?
        </h2>
        <ul className="flex flex-col gap-2.5">
          {TIPS.map((t, i) => (
            <li key={t} className="flex gap-3 text-sm text-slate-600">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 font-mono text-xs font-medium text-slate-900">
                {i + 1}
              </span>
              {t}
            </li>
          ))}
        </ul>
      </section>
    </AuthCard>
  );
}
