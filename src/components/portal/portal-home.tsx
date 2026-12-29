import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { DashAction, DashCard, DashHead, Quiet } from "@/components/dashboard/kit";

export type QuickAction = { href: string; label: string; description: string; icon: LucideIcon };

/** Portal landing before an account is linked: quick actions plus an honest empty state. */
export function PortalHome({
  greeting,
  intro,
  actions,
  empty,
}: {
  greeting: string;
  intro: string;
  actions: QuickAction[];
  empty: { title: string; description: string; cta?: { href: string; label: string } };
}) {
  return (
    <div className="mx-auto max-w-[1280px] space-y-6 pb-8">
      <DashHead title={greeting} description={intro} />
      {actions.length ? (
        <ul aria-label="Quick actions" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {actions.map((a) => (
            <li key={a.href}>
              <Link
                href={a.href}
                className="flex h-full items-start gap-4 rounded-[22px] border bg-card p-5 transition-colors hover:border-blue-500"
              >
                <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full ink-panel">
                  <a.icon className="size-5" />
                </span>
                <span>
                  <span className="block font-semibold">{a.label}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{a.description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <DashCard title="Getting started" tone="tile">
        <Quiet title={empty.title}>{empty.description}</Quiet>
        {empty.cta ? (
          <div className="flex justify-center pb-4">
            <DashAction href={empty.cta.href} tone="primary">
              {empty.cta.label}
            </DashAction>
          </div>
        ) : null}
      </DashCard>
    </div>
  );
}
