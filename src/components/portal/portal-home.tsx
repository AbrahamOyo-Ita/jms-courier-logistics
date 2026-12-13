import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState, type EmptyStateVariant } from "@/components/ui/empty-state";

export type QuickAction = { href: string; label: string; description: string; icon: LucideIcon };

/** Portal landing: quick actions plus an honest empty state until real data exists. */
export function PortalHome({
  greeting,
  intro,
  actions,
  empty,
}: {
  greeting: string;
  intro: string;
  actions: QuickAction[];
  empty: {
    variant: EmptyStateVariant;
    title?: string;
    description?: string;
    cta?: { href: string; label: string };
    secondaryCta?: { href: string; label: string };
  };
}) {
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-1">
        <h2 className="text-title font-bold">{greeting}</h2>
        <p className="text-muted-foreground">{intro}</p>
      </section>
      {actions.length ? (
        <section aria-label="Quick actions" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {actions.map((a) => (
            <Link
              key={a.href}
              href={a.href}
              className="group flex items-start gap-4 rounded-2xl border bg-card p-5 shadow-soft transition-[box-shadow,transform] duration-300 ease-out-soft hover:-translate-y-0.5 hover:shadow-lift"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
                <a.icon className="size-5" aria-hidden />
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="font-semibold">{a.label}</span>
                <span className="text-sm text-muted-foreground">{a.description}</span>
              </span>
            </Link>
          ))}
        </section>
      ) : null}
      <EmptyState
        variant={empty.variant}
        title={empty.title}
        description={empty.description}
        action={
          empty.cta ? (
            <Button asChild arrow>
              <Link href={empty.cta.href}>{empty.cta.label}</Link>
            </Button>
          ) : undefined
        }
        secondaryAction={
          empty.secondaryCta ? (
            <Button asChild variant="outline">
              <Link href={empty.secondaryCta.href}>{empty.secondaryCta.label}</Link>
            </Button>
          ) : undefined
        }
      />
    </div>
  );
}
