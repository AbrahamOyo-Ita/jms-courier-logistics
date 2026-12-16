import type { Metadata } from "next";
import Link from "next/link";
import { Siren } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { Chip, Empty } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { PreviewNote } from "@/components/transport/preview-note";
import { CASE_CATEGORY_LABEL } from "@/lib/transport/schemas";
import { adminDb } from "@/server/db";
import { CASE_PAGE_ROLES, transportStaffPage } from "@/server/transport/admin-page";

export const metadata: Metadata = { title: "Complaints and incidents" };

const SEVERITY_TONE = { urgent: "danger", high: "warning", normal: "neutral" } as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { live } = await transportStaffPage(CASE_PAGE_ROLES);
  const view = (await searchParams).view === "closed" ? "closed" : "open";
  const header = {
    icon: Siren,
    eyebrow: "JMS Logistics & Transport",
    title: "Complaints and incidents",
    description:
      "Safety incidents come first. Each case is investigated, the operator can respond, and the outcome (including suspension) is recorded on an append-only trail.",
  };
  if (!live)
    return (
      <BizPage {...header}>
        <PreviewNote />
      </BizPage>
    );
  let q = adminDb()
    .from("transport_cases")
    .select(
      "id,reference,kind,category,severity,status,mode,created_at,description,organizations(name),transport_drivers(full_name)",
    )
    .order("created_at", { ascending: false })
    .limit(200);
  q = view === "open" ? q.not("status", "in", "(resolved,closed)") : q.in("status", ["resolved", "closed"]);
  const { data } = await q;
  const rank = { urgent: 0, high: 1, normal: 2 } as Record<string, number>;
  const cases = [...(data ?? [])].sort(
    (a, b) =>
      (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3) ||
      (a.kind === "safety_incident" ? -1 : 0) - (b.kind === "safety_incident" ? -1 : 0),
  );
  return (
    <BizPage {...header}>
      <nav aria-label="Filter" className="flex gap-2">
        {(["open", "closed"] as const).map((v) => (
          <Link
            key={v}
            href={`?view=${v}`}
            aria-current={view === v ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${view === v ? "bg-navy-900 text-white" : "border bg-card"}`}
          >
            {v === "open" ? "Open" : "Resolved and closed"}
          </Link>
        ))}
      </nav>
      <Panel>
        {cases.length ? (
          <ul className="divide-y text-sm">
            {cases.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/admin/transport/cases/${c.id}`}
                  className="flex flex-wrap items-center gap-3 py-3 hover:bg-slate-50"
                >
                  <span className="w-28 font-mono font-semibold">{c.reference}</span>
                  <span className="min-w-48 flex-1">
                    <span className="font-semibold">
                      {c.kind === "safety_incident" ? "Safety incident" : "Complaint"}:{" "}
                      {CASE_CATEGORY_LABEL[c.category] ?? c.category}
                    </span>
                    <span className="block truncate text-muted-foreground">
                      {tripDateTime(c.created_at)} ·{" "}
                      {(c.organizations as unknown as { name: string } | null)?.name ?? "–"} ·{" "}
                      {(c.transport_drivers as unknown as { full_name: string } | null)?.full_name ?? "–"}
                    </span>
                  </span>
                  <Chip tone={SEVERITY_TONE[c.severity as keyof typeof SEVERITY_TONE] ?? "neutral"}>{c.severity}</Chip>
                  <Chip tone="info">{c.status.replaceAll("_", " ")}</Chip>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty
            title={view === "open" ? "No open cases" : "Nothing resolved yet"}
            body="Passengers report complaints and incidents from their trip page."
          />
        )}
      </Panel>
    </BizPage>
  );
}
