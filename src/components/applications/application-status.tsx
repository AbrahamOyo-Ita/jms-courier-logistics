import Link from "next/link";
import { Check, CircleDot, X } from "lucide-react";

import type { ApplicationSummary } from "@/lib/applications/views";
import {
  KIND_LABEL,
  REVIEW_TIME_PLACEHOLDER,
  STATUS_LABEL,
  applicationAction,
  nextStepCopy,
  reviewStages,
  statusTone,
} from "@/lib/applications/status";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const dateFmt = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const fmt = (iso: string | null) => (iso ? dateFmt.format(new Date(iso)) : null);

/** One application's review progress: Submitted → Under review → Decision. */
export function ApplicationStatusCard({ app, headingLevel = 2 }: { app: ApplicationSummary; headingLevel?: 2 | 3 }) {
  const stages = reviewStages(app.status);
  const action = applicationAction(app.kind, app.status);
  const H = headingLevel === 2 ? "h2" : "h3";
  const submitted = fmt(app.submittedAt);
  const reviewed = fmt(app.reviewedAt);

  return (
    <section className="flex flex-col gap-5 rounded-[24px] border bg-card p-5 shadow-soft sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <H className="font-display text-lg font-bold tracking-tight">{KIND_LABEL[app.kind]}</H>
          {app.name ? <p className="mt-0.5 text-sm text-muted-foreground">{app.name}</p> : null}
        </div>
        <Badge variant={statusTone(app.status)}>{STATUS_LABEL[app.status]}</Badge>
      </div>

      <ol className="grid grid-cols-3 gap-2" aria-label="Review progress">
        {stages.map((s) => (
          <li key={s.id} className="flex flex-col items-start gap-2">
            <span
              className={cn(
                "h-1.5 w-full rounded-full",
                s.state === "done" && "bg-success",
                s.state === "current" && "bg-blue-500",
                s.state === "failed" && "bg-danger",
                s.state === "upcoming" && "bg-slate-100 dark:bg-white/10",
              )}
              aria-hidden
            />
            <span className="inline-flex items-center gap-1.5 text-xs font-medium sm:text-sm">
              {s.state === "done" ? <Check className="size-3.5 text-success" aria-hidden /> : null}
              {s.state === "current" ? <CircleDot className="size-3.5 text-blue-600" aria-hidden /> : null}
              {s.state === "failed" ? <X className="size-3.5 text-danger" aria-hidden /> : null}
              {s.label}
              <span className="sr-only">
                {s.state === "done"
                  ? "(done)"
                  : s.state === "current"
                    ? "(in progress)"
                    : s.state === "failed"
                      ? "(needs attention)"
                      : "(not yet)"}
              </span>
            </span>
          </li>
        ))}
      </ol>

      <p className="text-sm text-slate-700 dark:text-muted-foreground">{nextStepCopy(app.kind, app.status)}</p>

      {app.status === "submitted" ? (
        <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          Typical review time: <Badge variant="placeholder">{REVIEW_TIME_PLACEHOLDER}</Badge>
        </p>
      ) : null}

      {app.reviewNote && (app.status === "rejected" || app.status === "suspended") ? (
        <div role="note" className="rounded-2xl border border-danger/30 bg-danger/5 p-4 text-sm">
          <p className="font-semibold">Note from the reviewer</p>
          <p className="mt-1 whitespace-pre-line text-slate-700 dark:text-muted-foreground">{app.reviewNote}</p>
        </div>
      ) : null}

      {submitted || reviewed ? (
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
          {submitted ? (
            <div className="flex gap-1">
              <dt>Submitted</dt>
              <dd className="font-medium text-foreground">{submitted}</dd>
            </div>
          ) : null}
          {reviewed ? (
            <div className="flex gap-1">
              <dt>Reviewed</dt>
              <dd className="font-medium text-foreground">{reviewed}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {action ? (
        <Button asChild arrow className="w-fit">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      ) : null}
    </section>
  );
}
