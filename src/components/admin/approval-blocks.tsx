import { CheckCircle2, ExternalLink, FileText, ImageOff, TriangleAlert } from "lucide-react";

import type { ApprovalStatus } from "@/lib/auth/access";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/approvals/transitions";
import { maskAccountNumber } from "@/lib/security/mask";
import { namesLookAlike } from "@/server/payments/paystack-banks";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { LocalTime } from "@/components/security/local-time";
import { DetailRow } from "@/components/security/section-card";
import { DOCUMENT_LABELS, SIGNED_URL_SECONDS, type DocumentView, type PayoutFields } from "./approval-data";

export function StatusBadge({ status }: { status: ApprovalStatus }) {
  return <Badge variant={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;
}

export function PayoutDetails({ payout, compareWith }: { payout: PayoutFields | null; compareWith: string | null }) {
  if (!payout?.payout_account_number) {
    return <p className="text-sm text-muted-foreground">No payout account added yet.</p>;
  }
  const match =
    payout.payout_account_name && compareWith ? namesLookAlike(payout.payout_account_name, compareWith) : null;
  return (
    <dl>
      <DetailRow label="Bank">{payout.payout_bank_name ?? "Unknown bank"}</DetailRow>
      <DetailRow label="Account number">
        <span className="font-mono tracking-wider">{maskAccountNumber(payout.payout_account_number)}</span>
      </DetailRow>
      <DetailRow label="Verified account name">
        <span className="flex flex-wrap items-center gap-2">
          {payout.payout_account_name ?? "Not verified"}
          {payout.payout_verified_at ? (
            <Badge variant="success">
              <CheckCircle2 aria-hidden /> Verified <LocalTime iso={payout.payout_verified_at} />
            </Badge>
          ) : (
            <Badge variant="warning">Not verified</Badge>
          )}
        </span>
      </DetailRow>
      {match !== null ? (
        <DetailRow label="Name check">
          {match ? (
            <span className="text-[#0f6b32] dark:text-[#5fd38a]">Looks like the same person as “{compareWith}”.</span>
          ) : (
            <span className="inline-flex items-start gap-1.5 text-[#8a4b00] dark:text-[#f5b453]">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              Doesn&apos;t clearly match “{compareWith}”. Check the ID documents before approving.
            </span>
          )}
        </DetailRow>
      ) : null}
    </dl>
  );
}

export function DocumentGrid({ documents }: { documents: DocumentView[] }) {
  if (documents.length === 0) {
    return (
      <EmptyState
        icon={<FileText />}
        title="No documents uploaded"
        description="Nothing has been uploaded for this application."
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted-foreground">
        Links are private and expire {SIGNED_URL_SECONDS / 60} minutes after this page loads. Refresh to get new ones.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {documents.map((d) => {
          const image = d.contentType.startsWith("image/");
          return (
            <li key={d.id} className="flex flex-col overflow-hidden rounded-2xl border bg-card">
              <div className="grid aspect-[4/3] place-items-center bg-muted">
                {d.url && image ? (
                  // Short-lived signed URL from private storage; next/image would cache it beyond its lifetime.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={d.url}
                    alt={DOCUMENT_LABELS[d.kind] ?? d.kind}
                    className="size-full object-cover"
                    loading="lazy"
                  />
                ) : d.url ? (
                  <FileText className="size-10 text-muted-foreground" aria-hidden />
                ) : (
                  <ImageOff className="size-10 text-muted-foreground" aria-hidden />
                )}
              </div>
              <div className="flex flex-col gap-1 p-3">
                <p className="text-sm font-semibold">{DOCUMENT_LABELS[d.kind] ?? d.kind}</p>
                <p className="text-xs text-muted-foreground">
                  {(d.sizeBytes / 1024 / 1024).toFixed(1)} MB · <LocalTime iso={d.createdAt} />
                </p>
                {d.url ? (
                  <a
                    href={d.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-fit items-center gap-1 text-sm font-medium text-blue-700 underline dark:text-highlight-offset-4 hover:underline"
                  >
                    {image ? "Open full size" : "Open PDF"} <ExternalLink className="size-3.5" aria-hidden />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                ) : (
                  <p className="text-xs text-danger">Couldn&apos;t create a link for this file.</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ReviewHistory({
  review,
  reviewer,
}: {
  review: { submitted_at: string | null; reviewed_at: string | null; review_note: string | null };
  reviewer: string | null;
}) {
  return (
    <dl>
      <DetailRow label="Submitted">
        {review.submitted_at ? <LocalTime iso={review.submitted_at} /> : "Not yet"}
      </DetailRow>
      <DetailRow label="Last reviewed">
        {review.reviewed_at ? (
          <>
            <LocalTime iso={review.reviewed_at} /> by {reviewer ?? "a JMS reviewer"}
          </>
        ) : (
          "Not yet"
        )}
      </DetailRow>
      {review.review_note ? <DetailRow label="Review note">{review.review_note}</DetailRow> : null}
    </dl>
  );
}
