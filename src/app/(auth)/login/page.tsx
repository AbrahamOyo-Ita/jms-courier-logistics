import type { Metadata } from "next";
import Link from "next/link";

import { safeNext } from "@/lib/auth/access";
import { loginErrorMessage, nextContext, withNext } from "@/lib/auth-flows/next-context";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your JMS account to book, pay for and track shipments.",
};

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function LoginPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const next = safeNext(one(sp.next));
  const context = nextContext(next);
  const errorMessage = loginErrorMessage(one(sp.error));
  return (
    <AuthCard
      eyebrow={context ? "Almost there" : "Welcome back"}
      title={context?.title ?? "Sign in to JMS"}
      description={context?.description ?? "Access your shipments, bookings and account in one place."}
      footer={
        <div className="flex flex-col gap-2">
          <p>
            New to JMS?{" "}
            <Link
              href={withNext("/signup", next)}
              className="font-semibold text-highlight transition-colors hover:text-slate-900"
            >
              Create an account
            </Link>
          </p>
          <p>
            Riding or running a courier company?{" "}
            <Link href="/partners" className="font-medium text-slate-900 transition-colors hover:text-blue-700">
              Partner with JMS
            </Link>
          </p>
        </div>
      }
    >
      <LoginForm
        next={next}
        initialError={errorMessage}
        googleEnabled={process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED === "true"}
      />
    </AuthCard>
  );
}
