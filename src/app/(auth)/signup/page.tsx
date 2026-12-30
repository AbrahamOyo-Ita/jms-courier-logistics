import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Building2, Check, UserRound } from "lucide-react";

import { safeNext } from "@/lib/auth/access";
import { nextContext, withNext } from "@/lib/auth-flows/next-context";
import { AuthCard } from "@/components/auth/auth-card";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Open a personal or business JMS account to book, pay for and track shipments.",
};

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const CHOICES = [
  {
    href: "/signup/personal",
    icon: UserRound,
    title: "Personal",
    lead: "For sending and receiving your own parcels.",
    points: ["Book and pay in minutes", "Track every delivery live", "Save addresses for next time"],
  },
  {
    href: "/signup/business",
    icon: Building2,
    title: "Business",
    lead: "For companies, online stores and teams that ship often.",
    points: ["Bulk booking and team access", "Invoices and business wallet", "Verified business profile (KYB)"],
  },
] as const;

export default async function SignupPage({ searchParams }: { searchParams: Search }) {
  const next = safeNext(one((await searchParams).next));
  const context = nextContext(next);
  return (
    <AuthCard
      eyebrow="Create your account"
      title="How will you ship with JMS?"
      description={
        context
          ? context.description
          : "Choose the account that fits. Both are free to open and work across road, air and sea."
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
            Want to deliver for JMS?{" "}
            <Link href="/partners" className="font-medium text-slate-900 transition-colors hover:text-blue-700">
              Become a rider or courier partner
            </Link>
          </span>
        </p>
      }
    >
      <ul className="flex flex-col gap-4" aria-label="Account types">
        {CHOICES.map((c) => (
          <li key={c.href}>
            <Link
              href={withNext(c.href, next)}
              className="group relative flex gap-4 rounded-[24px] border-[1.5px] border-slate-100 bg-white p-5 shadow-[0_1px_2px_rgba(6,18,46,0.04)] transition-[border-color,box-shadow,transform] duration-200 outline-none hover:-translate-y-0.5 hover:border-blue-700 hover:shadow-[0_12px_32px_-12px_rgba(20,47,122,0.28)] focus-visible:border-blue-700 focus-visible:ring-4 focus-visible:ring-blue-500/20 motion-reduce:transform-none sm:p-6"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-slate-50 text-blue-700 transition-colors group-hover:bg-blue-700 group-hover:text-white">
                <c.icon className="size-5.5" aria-hidden />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="font-display text-lg font-bold text-navy-950">{c.title} account</span>
                <span className="text-sm text-slate-600">{c.lead}</span>
                <span className="mt-2 flex flex-col gap-1.5">
                  {c.points.map((p) => (
                    <span key={p} className="flex items-center gap-2 text-sm text-slate-900">
                      <Check className="size-4 shrink-0 text-success" aria-hidden />
                      {p}
                    </span>
                  ))}
                </span>
              </span>
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center self-start rounded-full bg-blue-700 text-white transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none"
              >
                <ArrowUpRight className="size-4.5" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </AuthCard>
  );
}
