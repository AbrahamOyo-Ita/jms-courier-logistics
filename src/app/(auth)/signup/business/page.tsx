import type { Metadata } from "next";
import Link from "next/link";

import { safeNext } from "@/lib/auth/access";
import { withNext } from "@/lib/auth-flows/next-context";
import { AuthCard } from "@/components/auth/auth-card";
import { BusinessSignupForm } from "./business-signup-form";

export const metadata: Metadata = {
  title: "Open a business account",
  description: "Open a JMS business account for bulk booking, team access, invoices and a business wallet.",
};

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function BusinessSignupPage({ searchParams }: { searchParams: Search }) {
  const next = safeNext(one((await searchParams).next));
  return (
    <AuthCard
      eyebrow="Business account"
      title="Open a business account"
      description="Two quick steps: your details, then your company's. After you confirm your email and phone, you'll upload your business documents for verification."
      footer={
        <p>
          Already have an account?{" "}
          <Link
            href={withNext("/login", next)}
            className="font-semibold text-highlight transition-colors hover:text-slate-900"
          >
            Sign in
          </Link>
          <span className="mt-2 block">
            Just sending your own parcels?{" "}
            <Link
              href={withNext("/signup/personal", next)}
              className="font-medium text-slate-900 transition-colors hover:text-blue-700"
            >
              Create a personal account
            </Link>
          </span>
        </p>
      }
    >
      <BusinessSignupForm next={next} />
    </AuthCard>
  );
}
