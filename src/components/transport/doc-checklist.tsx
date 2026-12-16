import { ApprovalChip } from "./chips";

export type DocRow = {
  id: string;
  kind: string;
  status: string;
  expires_on: string | null;
  review_note: string | null;
  created_at: string;
};

/** Required documents with the latest upload's state (missing, pending, accepted, rejected, expired). */
export function DocChecklist({ required, docs }: { required: { kind: string; label: string }[]; docs: DocRow[] }) {
  return (
    <ul className="divide-y text-sm">
      {required.map((r) => {
        const latest = docs
          .filter((d) => d.kind === r.kind)
          .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
        return (
          <li key={r.kind} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>
              {r.label}
              {latest?.expires_on ? (
                <span className="block text-xs text-muted-foreground">Expires {latest.expires_on}</span>
              ) : null}
              {latest?.review_note && latest.status === "rejected" ? (
                <span className="block text-xs text-red-700">{latest.review_note}</span>
              ) : null}
            </span>
            <ApprovalChip status={latest?.status ?? "missing"} label={latest ? undefined : "missing"} />
          </li>
        );
      })}
    </ul>
  );
}
