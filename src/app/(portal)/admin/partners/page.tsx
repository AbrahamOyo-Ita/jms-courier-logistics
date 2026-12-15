import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Bike, Building2, ChevronRight, Inbox, Store } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ApprovalStatus } from "@/lib/auth/access";
import { REVIEWER_ROLES, STATUS_LABEL, type ApplicationKind } from "@/lib/approvals/transitions";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingRegion, SkeletonList } from "@/components/ui/skeletons";
import { LocalTime } from "@/components/security/local-time";
import { StatusBadge } from "@/components/admin/approval-blocks";
import { countSubmitted, loadQueue, reviewerScopes } from "@/components/admin/approval-data";

export const metadata: Metadata = { title: "Partners & riders" };

const TABS: { kind: ApplicationKind; slug: string; label: string; icon: typeof Bike; blurb: string }[] = [
  { kind: "rider", slug: "riders", label: "Riders", icon: Bike, blurb: "Independent last-mile riders" },
  {
    kind: "company",
    slug: "companies",
    label: "Courier companies",
    icon: Building2,
    blurb: "Courier and freight partners",
  },
  { kind: "business", slug: "businesses", label: "Businesses", icon: Store, blurb: "Merchant KYB verification" },
];

const FILTERS: { value: string; statuses: ApprovalStatus[]; label: string }[] = [
  { value: "submitted", statuses: ["submitted"], label: STATUS_LABEL.submitted },
  { value: "approved", statuses: ["approved"], label: STATUS_LABEL.approved },
  { value: "suspended", statuses: ["suspended"], label: STATUS_LABEL.suspended },
  { value: "rejected", statuses: ["rejected"], label: STATUS_LABEL.rejected },
];

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function PartnersQueuePage({ searchParams }: { searchParams: Search }) {
  const session = await requireStaffPage(REVIEWER_ROLES);
  const sp = await searchParams;
  const tab = TABS.find((t) => t.slug === one(sp.tab)) ?? TABS[0]!;
  const filter = FILTERS.find((f) => f.value === one(sp.status)) ?? FILTERS[0]!;
  const live = adminConfigured() && session.kind === "user";
  const counts = live ? await Promise.all(TABS.map((t) => countSubmitted(t.kind))) : TABS.map(() => null);
  const href = (t: string, s: string) => `/admin/partners?tab=${t}&status=${s}`;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl font-bold tracking-tight md:text-3xl">Approvals</h2>
        <p className="text-muted-foreground">
          Nobody works for JMS or gets full business access until a reviewer approves them. Oldest submissions first.
        </p>
      </div>

      <nav aria-label="Application type" className="grid gap-2 sm:grid-cols-3">
        {TABS.map((t, i) => {
          const active = t.slug === tab.slug;
          return (
            <Link
              key={t.slug}
              href={href(t.slug, filter.value)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-2xl border p-4 transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                active ? "border-blue-700 bg-blue-700 text-white" : "bg-card hover:border-slate-400",
              )}
            >
              <t.icon className={cn("size-5 shrink-0", active ? "text-gold-400" : "text-blue-600")} aria-hidden />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{t.label}</span>
                <span className={cn("truncate text-xs", active ? "text-white/75" : "text-muted-foreground")}>
                  {t.blurb}
                </span>
              </span>
              {counts[i] ? (
                <span
                  className={cn(
                    "grid min-w-7 place-items-center rounded-full px-2 py-0.5 text-xs font-bold",
                    active ? "bg-gold-400 text-navy-950" : "bg-accent text-accent-foreground",
                  )}
                  aria-label={`${counts[i]} awaiting review`}
                >
                  {counts[i]}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <nav aria-label="Status" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={href(tab.slug, f.value)}
            aria-current={f.value === filter.value ? "page" : undefined}
            className={cn(
              "inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
              f.value === filter.value
                ? "border-foreground bg-foreground text-background"
                : "bg-card hover:border-slate-400",
            )}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      <Suspense
        key={`${tab.slug}-${filter.value}`}
        fallback={
          <LoadingRegion label="Loading applications">
            <SkeletonList rows={5} />
          </LoadingRegion>
        }
      >
        <QueueList
          live={live}
          userId={session.user.id}
          kind={tab.kind}
          slug={tab.slug}
          statuses={filter.statuses}
          label={tab.label}
        />
      </Suspense>
    </div>
  );
}

async function QueueList({
  live,
  userId,
  kind,
  slug,
  statuses,
  label,
}: {
  live: boolean;
  userId: string;
  kind: ApplicationKind;
  slug: string;
  statuses: ApprovalStatus[];
  label: string;
}) {
  if (!live) {
    return (
      <EmptyState
        icon={<Inbox />}
        title="The queue is empty in this preview"
        description="This preview isn't connected to the JMS database. Applications appear here once accounts are live. Nothing here is sample data."
      />
    );
  }
  let items;
  try {
    items = await loadQueue(kind, statuses, await reviewerScopes(userId));
  } catch (e) {
    console.error(JSON.stringify({ level: "error", msg: "approvals_queue_failed", error: String(e) }));
    return <EmptyState tone="error" title="We couldn't load the queue" description="Refresh the page to try again." />;
  }
  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Inbox />}
        title={statuses.includes("submitted") ? "Nothing waiting for review" : `No ${label.toLowerCase()} here`}
        description={
          statuses.includes("submitted")
            ? "New applications in your scope will appear here as soon as they're submitted."
            : "Nothing in your scope has this status."
        }
      />
    );
  }
  return (
    <ul className="flex flex-col divide-y overflow-hidden rounded-3xl border bg-card shadow-soft">
      {items.map((i) => (
        <li key={i.id}>
          <Link
            href={`/admin/partners/${slug}/${i.id}`}
            className="flex items-center gap-3 p-4 outline-none hover:bg-accent/50 focus-visible:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:ring-inset md:px-6"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate font-semibold">{i.name}</span>
              <span className="truncate text-sm text-muted-foreground">{i.subtitle || "No details yet"}</span>
              <span className="text-xs text-muted-foreground">
                Submitted <LocalTime iso={i.submittedAt} />
              </span>
            </span>
            <StatusBadge status={i.status} />
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
