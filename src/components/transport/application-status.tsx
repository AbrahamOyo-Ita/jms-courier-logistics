import Link from "next/link";

import { ApprovalChip } from "./chips";
import { DocChecklist, type DocRow } from "./doc-checklist";
import { DocumentUpload } from "./document-upload";

/** Status, reviewer note, document checklist and uploads for a driver or operator application. */
export function TransportApplicationStatus({
  title,
  status,
  reviewNote,
  subjectType,
  subjectId,
  required,
  docs,
  portalHref,
  canUpload,
}: {
  title: string;
  status: string;
  reviewNote: string | null;
  subjectType: "driver" | "operator";
  subjectId: string;
  required: { kind: string; label: string; expires: boolean }[];
  docs: DocRow[];
  portalHref: string;
  canUpload: boolean;
}) {
  const missing = required.filter(
    (r) => !docs.some((d) => d.kind === r.kind && d.status !== "rejected" && d.status !== "expired"),
  );
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <section className="rounded-[28px] border bg-card p-6 shadow-soft sm:p-8" aria-labelledby="app-status">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="app-status" className="text-title font-bold">
            {title}
          </h2>
          <ApprovalChip status={status} />
        </div>
        {status === "approved" ? (
          <p className="mt-3 text-sm">
            You&apos;re approved.{" "}
            <Link href={portalHref} className="font-semibold text-blue-700 dark:text-highlight underline-offset-4 hover:underline">
              Open your portal
            </Link>
            .
          </p>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            {missing.length
              ? `Upload the ${missing.length} remaining document${missing.length === 1 ? "" : "s"} below. JMS reviews your application once everything is in.`
              : "Everything is in. The JMS partner team is reviewing your application and will text and email you with a decision."}
          </p>
        )}
        {reviewNote && status !== "approved" ? (
          <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Reviewer&apos;s note: {reviewNote}</p>
        ) : null}
        <h3 className="mt-6 font-semibold">Documents</h3>
        <DocChecklist required={required} docs={docs} />
      </section>
      {canUpload && required.length ? (
        <section className="rounded-[28px] border bg-card p-6 shadow-soft sm:p-8" aria-labelledby="upload-title">
          <h2 id="upload-title" className="text-title font-bold">
            Upload a document
          </h2>
          <p className="mt-2 mb-4 text-sm text-muted-foreground">
            Clear photo or PDF, up to 10 MB. Stored privately; only the JMS review team can see it.
          </p>
          <DocumentUpload subjectType={subjectType} subjectId={subjectId} kinds={required} />
        </section>
      ) : null}
    </div>
  );
}
