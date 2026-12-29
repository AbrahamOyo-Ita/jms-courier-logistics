import { TRIP_STATUS_META, type TripEventStatus } from "@/lib/transport/trip-status";

const TONE: Record<string, string> = {
  neutral: "bg-slate-100 text-slate-700",
  info: "bg-blue-50 text-blue-800",
  success: "bg-green-50 text-green-800",
  warning: "bg-amber-50 text-amber-800",
  danger: "bg-red-50 text-red-800",
};

export function Chip({ tone = "neutral", children }: { tone?: keyof typeof TONE; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[tone]}`}>
      {children}
    </span>
  );
}

export function TripChip({ status }: { status: TripEventStatus }) {
  const meta = TRIP_STATUS_META[status];
  return <Chip tone={meta.tone}>{meta.label}</Chip>;
}

const APPROVAL_TONE: Record<string, keyof typeof TONE> = {
  approved: "success",
  accepted: "success",
  active: "success",
  submitted: "info",
  pending: "info",
  pending_compliance: "warning",
  draft: "neutral",
  rejected: "danger",
  suspended: "danger",
  expired: "danger",
};

export function ApprovalChip({ status, label }: { status: string; label?: string }) {
  return <Chip tone={APPROVAL_TONE[status] ?? "neutral"}>{label ?? status.replaceAll("_", " ")}</Chip>;
}

export function Stars({ value }: { value: number | null }) {
  if (value === null) return <span className="text-muted-foreground">No ratings</span>;
  return (
    <span className="font-mono tabular-nums" aria-label={`${value} out of 5`}>
      {value.toFixed(1)}{" "}
      <span aria-hidden className="text-gold-500">
        ★
      </span>
    </span>
  );
}

export function Empty({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed p-8 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{body}</p>
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}
