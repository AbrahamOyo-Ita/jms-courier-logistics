"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Route, ScanLine } from "lucide-react";
import { cityLabel } from "@/components/dashboard/city";
import { DashAction, DashCard, DashHead, Quiet, StatRail } from "@/components/dashboard/kit";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { respondPartnerJob } from "@/server/actions/phase6";

export type PartnerJob = {
  id: string;
  shipment_id: string;
  status: string;
  kind: string;
  created_at: string;
  offer_expires_at: string | null;
  commission_minor: number | null;
  commission_currency: string | null;
  trackingId: string;
  origin: string;
  destination: string;
  shipmentStatus: string;
};

export function PartnerDashboard({
  jobs,
  organizationName,
  isAdmin,
  orgId,
}: {
  jobs: PartnerJob[];
  organizationName: string | null;
  isAdmin: boolean;
  orgId: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState("");
  React.useEffect(() => {
    if (!orgId) return;
    const db = getSupabaseBrowserClient();
    const channel = db
      .channel(`partner-jobs-${orgId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "delivery_jobs", filter: `partner_org_id=eq.${orgId}` },
        () => {
          navigator.vibrate?.(80);
          router.refresh();
        },
      )
      .subscribe();
    return () => {
      void db.removeChannel(channel);
    };
  }, [orgId, router]);
  async function respond(id: string, accept: boolean) {
    setBusy(id);
    setMessage("");
    const result = await respondPartnerJob(id, accept);
    setBusy(null);
    if (result.ok) router.refresh();
    else setMessage(result.message);
  }
  const offered = jobs.filter((job) => job.status === "assigned");
  const active = jobs.filter((job) => job.status === "in_progress");
  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-8">
      <DashHead
        title={organizationName ?? "Your company"}
        description="Contract offers, handovers and settlements in one place."
        actions={
          <DashAction href="/partner/handover" icon={ScanLine} tone="primary">
            Scan a handover
          </DashAction>
        }
      />
      {message && (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {message}
        </p>
      )}
      <StatRail
        stats={[
          { label: "In progress", value: active.length, note: "Contracts you are moving" },
          { label: "Offers", value: offered.length, note: "Waiting for your answer", alert: offered.length > 0 },
          {
            label: "Completed",
            value: jobs.filter((j) => j.status === "completed").length,
            note: "In your latest 100 jobs",
            href: "/partner/settlements",
          },
        ]}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <DashCard title="Contract offers" meta={offered.length ? `${offered.length} waiting` : undefined}>
          {offered.length ? (
            <ul className="divide-y">
              {offered.map((job) => (
                <li key={job.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h4 className="text-base font-bold">
                        {cityLabel(job.origin)} to {cityLabel(job.destination)}
                      </h4>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Line haul, <span className="font-mono">{job.trackingId}</span>
                      </p>
                    </div>
                    <span className="rounded-full bg-gold-100 px-3 py-1 text-xs font-semibold text-[#6b3f00]">
                      {job.offer_expires_at
                        ? `Expires ${new Date(job.offer_expires_at).toLocaleString("en-GB")}`
                        : "Waiting for an answer"}
                    </span>
                  </div>
                  {isAdmin ? (
                    <div className="mt-4 flex gap-2">
                      <button
                        disabled={busy === job.id}
                        onClick={() => void respond(job.id, true)}
                        className="h-11 rounded-full bg-blue-700 px-5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50"
                      >
                        Accept contract
                      </button>
                      <button
                        disabled={busy === job.id}
                        onClick={() => void respond(job.id, false)}
                        className="h-11 rounded-full border px-5 text-sm font-semibold hover:border-blue-500 disabled:opacity-50"
                      >
                        Decline
                      </button>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-muted-foreground">A company admin can answer this offer.</p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Quiet title="No offers waiting">New line-haul contracts from JMS show here.</Quiet>
          )}
        </DashCard>
        <DashCard title="In progress" tone="ink" href="/partner/handover" hrefLabel="Scan a handover">
          {active.length ? (
            <ul className="space-y-1">
              {active.map((job) => (
                <li key={job.id}>
                  <Link
                    href={`/partner/handover?tracking=${encodeURIComponent(job.trackingId)}`}
                    className="-mx-2 flex min-h-14 items-center gap-3 rounded-2xl px-2 transition-colors hover:bg-white/10"
                  >
                    <span aria-hidden className="grid size-9 place-items-center rounded-full bg-white text-blue-800">
                      <Route className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-sm">
                        {cityLabel(job.origin)} to {cityLabel(job.destination)}
                      </strong>
                      <span className="font-mono text-xs text-white/80">{job.trackingId}</span>
                    </span>
                    <ArrowUpRight className="size-5" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex h-full min-h-32 items-end text-sm text-white/85">Contracts you accept show here.</p>
          )}
        </DashCard>
      </div>
    </div>
  );
}
