import Link from "next/link";
import { ArrowLeft, Inbox } from "lucide-react";

import type { ApprovalStatus } from "@/lib/auth/access";
import type { ApplicationKind } from "@/lib/approvals/transitions";
import { EmptyState } from "@/components/ui/empty-state";
import { ReviewActions } from "@/components/admin/review-actions";
import { StatusBadge } from "@/components/admin/approval-blocks";

const BACK: Record<ApplicationKind, string> = {
  rider: "/admin/partners?tab=riders",
  company: "/admin/partners?tab=companies",
  business: "/admin/partners?tab=businesses",
};

export function BackToQueue({ kind }: { kind: ApplicationKind }) {
  return (
    <Link
      href={BACK[kind]}
      className="inline-flex w-fit items-center gap-2 rounded-full text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/40"
    >
      <ArrowLeft className="size-4" aria-hidden /> Back to approvals
    </Link>
  );
}

/** Title block plus the sticky decision panel shared by the three detail pages. */
export function DetailHeader({
  kind,
  id,
  title,
  subtitle,
  status,
}: {
  kind: ApplicationKind;
  id: string;
  title: string;
  subtitle?: string;
  status: ApprovalStatus;
}) {
  return (
    <div className="flex flex-col gap-4">
      <BackToQueue kind={kind} />
      <div className="flex flex-col gap-4 rounded-3xl bg-navy-900 p-5 text-white md:flex-row md:items-end md:justify-between md:p-7">
        <div className="flex min-w-0 flex-col gap-2">
          <StatusBadge status={status} />
          <h2 className="font-display text-2xl font-bold tracking-tight break-words md:text-3xl">{title}</h2>
          {subtitle ? <p className="text-sm text-white/75">{subtitle}</p> : null}
        </div>
        <div className="rounded-2xl bg-white p-3 text-foreground dark:bg-card [&_p]:max-w-xs">
          <ReviewActions kind={kind} id={id} status={status} />
        </div>
      </div>
    </div>
  );
}

export function PreviewDetail({ kind }: { kind: ApplicationKind }) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <BackToQueue kind={kind} />
      <EmptyState
        icon={<Inbox />}
        title="Applications appear here once accounts are live"
        description="This preview isn't connected to the JMS database, so there is no application to show. Nothing here is sample data."
      />
    </div>
  );
}

export function LoadFailed({ kind }: { kind: ApplicationKind }) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <BackToQueue kind={kind} />
      <EmptyState tone="error" title="We couldn't load this application" description="Refresh the page to try again." />
    </div>
  );
}
