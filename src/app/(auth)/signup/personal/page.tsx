import type { Metadata } from "next";
import Link from "next/link";

import { safeNext } from "@/lib/auth/access";
import { nextContext, withNext } from "@/lib/auth-flows/next-context";
import { AuthCard } from "@/components/auth/auth-card";
import { PersonalSignupForm } from "./personal-signup-form";

export const metadata: Metadata = {
  title: "Create a personal account",
  description: "Open a free JMS personal account to send, pay for and track parcels.",
};

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function PersonalSignupPage({ searchParams }: { searchParams: Search }) {
  const next = safeNext(one((await searchParams).next));
  const context = nextContext(next);
  return (
    <AuthCard
      eyebrow="Personal account"
      title="Create your JMS account"
      description={
        context
          ? context.description
          : "Send parcels across town, across Nigeria or around the world, and follow every step."
      }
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
            Shipping for a company?{" "}
            <Link
              href={withNext("/signup/business", next)}
              className="font-medium text-slate-900 transition-colors hover:text-blue-700"
            >
              Open a business account
            </Link>
          </span>
        </p>
      }
    >
      <PersonalSignupForm next={next} />
    </AuthCard>
  );
}
