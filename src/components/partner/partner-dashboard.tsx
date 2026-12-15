"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Building2, Clock3, PackageCheck, Route } from "lucide-react";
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
  const reduce = useReducedMotion();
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
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <motion.header
        initial={reduce ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-[28px] bg-[#071c45] p-7 text-white sm:p-9"
      >
        <div className="absolute -top-24 -right-20 size-80 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="relative">
          <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]">
            <Building2 className="size-6" />
          </span>
          <p className="text-xs font-bold tracking-[.18em] text-[#efc273] uppercase">Courier partner</p>
          <h2 className="mt-2 font-display text-3xl font-bold sm:text-4xl">
            {organizationName ?? "Your company"} operations
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[#c2d0ed]">
            Contracts, handovers and settlements in one place.
          </p>
        </div>
      </motion.header>
      {message && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {message}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Offers" count={offered.length} icon={Clock3} />
        <Metric label="Active contracts" count={active.length} icon={Route} />
        <Link
          href="/partner/settlements"
          className="flex items-center justify-between rounded-[22px] border bg-card p-5 shadow-sm hover:border-blue-400"
        >
          <span>
            <PackageCheck className="mb-3 size-5 text-blue-700" />
            <strong className="block font-display text-lg">Settlements</strong>
            <span className="text-xs text-muted-foreground">Earnings and payout requests</span>
          </span>
          <ArrowUpRight className="size-5 text-blue-700" />
        </Link>
      </div>
      <section className="space-y-3">
        <h3 className="font-display text-xl font-bold">Contract offers</h3>
        {offered.map((job) => (
          <article key={job.id} className="rounded-[24px] border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold tracking-wider text-blue-700 uppercase">Line haul</p>
                <h4 className="mt-1 font-display text-lg font-bold">
                  {job.origin} → {job.destination}
                </h4>
                <p className="mt-1 font-mono text-xs text-muted-foreground">{job.trackingId}</p>
              </div>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
                {job.offer_expires_at
                  ? `Expires ${new Date(job.offer_expires_at).toLocaleString("en-GB")}`
                  : "Awaiting response"}
              </span>
            </div>
            {isAdmin ? (
              <div className="mt-5 flex gap-2 border-t pt-4">
                <button
                  disabled={busy === job.id}
                  onClick={() => void respond(job.id, true)}
                  className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50"
                >
                  Accept contract
                </button>
                <button
                  disabled={busy === job.id}
                  onClick={() => void respond(job.id, false)}
                  className="h-11 rounded-xl border px-5 text-sm font-semibold disabled:opacity-50"
                >
                  Decline
                </button>
              </div>
            ) : (
              <p className="mt-4 text-xs text-muted-foreground">A company admin can respond to this offer.</p>
            )}
          </article>
        ))}
        {offered.length === 0 && <Empty text="No contract offers are waiting for your company." />}
      </section>
      <section className="space-y-3">
        <h3 className="font-display text-xl font-bold">In progress</h3>
        {active.map((job) => (
          <Link
            href={`/partner/handover?tracking=${encodeURIComponent(job.trackingId)}`}
            key={job.id}
            className="group flex items-center gap-4 rounded-[22px] border bg-card p-5 shadow-sm hover:border-blue-400"
          >
            <span className="grid size-12 place-items-center rounded-2xl bg-blue-50 text-blue-700">
              <Route className="size-5" />
            </span>
            <span className="flex-1">
              <strong className="block">
                {job.origin} → {job.destination}
              </strong>
              <span className="font-mono text-xs text-muted-foreground">{job.trackingId}</span>
            </span>
            <ArrowUpRight className="size-5 text-blue-700" />
          </Link>
        ))}
        {active.length === 0 && <Empty text="Accepted contracts will appear here." />}
      </section>
    </div>
  );
}
function Metric({ label, count, icon: Icon }: { label: string; count: number; icon: typeof Clock3 }) {
  return (
    <div className="rounded-[22px] border bg-card p-5 shadow-sm">
      <Icon className="mb-3 size-5 text-blue-700" />
      <p className="text-xs font-semibold text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold">{count}</p>
    </div>
  );
}
function Empty({ text }: { text: string }) {
  return (
    <p className="rounded-[22px] border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">{text}</p>
  );
}
