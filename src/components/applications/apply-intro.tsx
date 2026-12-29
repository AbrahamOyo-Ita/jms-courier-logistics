import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Clock, LockKeyhole, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { REVIEW_TIME_PLACEHOLDER } from "@/lib/applications/status";

export type IntroNeed = { icon: LucideIcon; title: string; body: string };

/**
 * Shown to signed-out visitors on /partners/apply/*: what to have ready, how review
 * works, and the way in (an account keeps progress safe across devices).
 */
export function ApplyIntro({
  kind,
  needs,
  next,
}: {
  kind: "rider" | "courier" | "driver" | "operator";
  needs: IntroNeed[];
  /** Where to come back to after signing up or logging in. */
  next: string;
}) {
  const copy = {
    rider: {
      fill: "About ten short steps. Use your phone camera for your ID, licence and selfie.",
      done: "We'll text and email you. Once approved, open the rider app and go online.",
      minutes: "15",
      href: "/partners/riders",
      link: "riding with JMS",
    },
    courier: {
      fill: "Company details, licence, coverage, fleet, contact and payout account.",
      done: "We'll contact your company. Once approved, your team gets the partner portal.",
      minutes: "20",
      href: "/partners/couriers",
      link: "partnering with JMS as a company",
    },
    driver: {
      fill: "Your licence and emergency contact, then photos of your licence and ID.",
      done: "We'll text and email you. Once approved, your trips appear in the driver app.",
      minutes: "10",
      href: "/partners",
      link: "partnering with JMS",
    },
    operator: {
      fill: "Company, operating licence, insurance and payout account, then upload the documents.",
      done: "Once approved, add your vehicles and drivers and propose fares in the operator portal.",
      minutes: "20",
      href: "/partners",
      link: "partnering with JMS",
    },
  }[kind];
  const steps = [
    {
      title: "Create your account",
      body: "A free JMS account keeps your progress safe, so you can stop and continue on any device.",
    },
    {
      title: "Fill in the application",
      body: copy.fill,
    },
    {
      title: "JMS reviews it",
      body: "A member of the partner team checks every detail and document. Nobody works until they're approved.",
    },
    {
      title: "Get your decision",
      body: copy.done,
    },
  ];
  const q = `?next=${encodeURIComponent(next)}`;
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-5 py-10 md:px-8 md:py-14">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-labelledby="needs-title" className="rounded-[28px] border bg-card p-6 shadow-soft sm:p-8">
          <h2 id="needs-title" className="text-title font-bold">
            What you&apos;ll need
          </h2>
          <p className="mt-2 text-muted-foreground">
            Have these ready and the application takes about {copy.minutes} minutes.
          </p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {needs.map((n) => (
              <li key={n.title} className="flex gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-blue-700 dark:text-highlight">
                  <n.icon className="size-5" aria-hidden />
                </span>
                <span>
                  <span className="block font-semibold">{n.title}</span>
                  <span className="text-sm text-muted-foreground">{n.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <aside
          aria-labelledby="start-title"
          className="flex flex-col gap-5 rounded-[28px] bg-navy-900 p-6 text-white shadow-lift sm:p-8"
        >
          <h2 id="start-title" className="text-2xl font-bold">
            Start your application
          </h2>
          <p className="text-white/80">
            Create a free account first, or log in if you already have one. You&apos;ll come straight back here.
          </p>
          <div className="flex flex-col gap-3">
            <Button asChild variant="gold" size="lg" arrow>
              <Link href={`/signup/personal${q}`}>Create an account</Link>
            </Button>
            <Button asChild variant="glass" size="lg">
              <Link href={`/login${q}`}>I already have an account</Link>
            </Button>
          </div>
          <ul className="mt-2 flex flex-col gap-3 text-sm text-white/80">
            <li className="flex gap-2">
              <LockKeyhole className="mt-0.5 size-4 shrink-0 text-gold-400" aria-hidden />
              Documents are stored privately and seen only by the JMS review team.
            </li>
            <li className="flex gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-gold-400" aria-hidden />
              JMS never charges a fee to apply or to speed up a review.
            </li>
            <li className="flex flex-wrap items-center gap-2">
              <Clock className="size-4 shrink-0 text-gold-400" aria-hidden />
              Typical review time:
              <Badge variant="placeholder">{REVIEW_TIME_PLACEHOLDER}</Badge>
            </li>
          </ul>
        </aside>
      </div>

      <section aria-labelledby="review-title" className="rounded-[28px] border bg-card p-6 shadow-soft sm:p-8">
        <h2 id="review-title" className="text-title font-bold">
          How review works
        </h2>
        <ol className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.title} className="flex flex-col gap-2 rounded-[20px] bg-slate-50 p-5 dark:bg-white/[0.03]">
              <span className="font-mono text-sm font-medium text-blue-700 dark:text-highlight">0{i + 1}</span>
              <span className="font-semibold">{s.title}</span>
              <span className="text-sm text-muted-foreground">{s.body}</span>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-muted-foreground">
          Want the full picture first? Read{" "}
          <Link
            href={copy.href}
            className="dark:text-highlight-offset-4 font-medium text-blue-700 underline hover:underline"
          >
            {copy.link}
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
