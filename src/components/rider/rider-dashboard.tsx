"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Clock3, Navigation } from "lucide-react";
import { cityLabel } from "@/components/dashboard/city";
import { DashCard, Quiet, StatRail } from "@/components/dashboard/kit";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { respondRiderJob, setRiderOnline } from "@/server/actions/phase6";

export type RiderJob = {
  id: string;
  shipment_id: string;
  status: string;
  kind: string;
  created_at: string;
  offer_expires_at: string | null;
  commission_minor: number | null;
  commission_currency: string | null;
  trackingId: string;
  shipmentStatus: string;
  origin: string;
  destination: string;
  eta: string | null;
  pickupAddress: unknown;
  deliveryAddress: unknown;
};

function Countdown({ expiresAt, now }: { expiresAt: string | null; now: number }) {
  if (!expiresAt) return <span>Awaiting response</span>;
  const seconds = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 1000));
  return (
    <span className={seconds === 0 ? "text-red-700" : ""}>
      {seconds === 0 ? "Expired" : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} left`}
    </span>
  );
}

export function RiderDashboard({
  jobs,
  online,
  riderId,
}: {
  jobs: RiderJob[];
  online: boolean;
  riderId: string | null;
}) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [isOnline, setIsOnline] = React.useState(online);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState("");
  const [alertCount, setAlertCount] = React.useState(0);
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  React.useEffect(() => {
    if (!riderId) return;
    const db = getSupabaseBrowserClient();
    const channel = db
      .channel(`rider-jobs-${riderId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "delivery_jobs", filter: `rider_id=eq.${riderId}` },
        () => {
          setAlertCount((count) => count + 1);
          navigator.vibrate?.([90, 50, 90]);
          try {
            const context = new AudioContext();
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            oscillator.connect(gain);
            gain.connect(context.destination);
            gain.gain.value = 0.04;
            oscillator.frequency.value = 660;
            oscillator.start();
            oscillator.stop(context.currentTime + 0.12);
            oscillator.onended = () => void context.close();
          } catch {
            /* interaction may be required */
          }
          router.refresh();
        },
      )
      .subscribe();
    return () => {
      void db.removeChannel(channel);
    };
  }, [riderId, router]);
  async function toggle() {
    setBusy("presence");
    const result = await setRiderOnline(!isOnline);
    setBusy(null);
    if (result.ok) setIsOnline(!isOnline);
    else setMessage(result.message);
  }
  async function respond(id: string, accept: boolean) {
    setBusy(id);
    setMessage("");
    const result = await respondRiderJob(id, accept);
    setBusy(null);
    if (result.ok) router.refresh();
    else setMessage(result.message);
  }
  const offers = jobs.filter((job) => job.status === "assigned");
  const active = jobs.filter((job) => job.status === "in_progress");
  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-8">
      <header
        className={`flex flex-wrap items-center justify-between gap-5 rounded-[26px] p-5 transition-colors sm:p-6 ${isOnline ? "ink-panel" : "bg-tile"}`}
      >
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">
            {isOnline ? "You're online" : "You're offline"}
          </h2>
          <p className={`mt-1 max-w-md text-sm ${isOnline ? "text-white/85" : "text-muted-foreground"}`}>
            {isOnline
              ? "New offers come to you while JMS is open. Keep the app open on a delivery."
              : "Go online to get delivery offers in your area."}
          </p>
        </div>
        <button
          onClick={() => void toggle()}
          disabled={busy === "presence" || !riderId}
          aria-pressed={isOnline}
          className={`inline-flex h-14 items-center gap-3 rounded-full px-7 text-base font-bold transition-colors disabled:opacity-50 ${isOnline ? "bg-white text-navy-950 hover:bg-slate-100" : "bg-blue-700 text-white hover:bg-blue-800"}`}
        >
          <span aria-hidden className={`size-3 rounded-full ${isOnline ? "bg-success" : "bg-white/60"}`} />
          {isOnline ? "Go offline" : "Go online"}
        </button>
      </header>
      {alertCount > 0 && (
        <p role="status" className="rounded-2xl bg-accent p-4 text-sm text-accent-foreground">
          Your jobs changed, so the list has been refreshed.
        </p>
      )}
      {message && (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {message}
        </p>
      )}
      <StatRail
        lead={!isOnline}
        stats={[
          { label: "Active jobs", value: active.length, note: "Accepted and under way" },
          { label: "Offers", value: offers.length, note: "Waiting for your answer", alert: offers.length > 0 },
          {
            label: "Earnings",
            value: <span className="text-2xl">View</span>,
            note: "History and payouts",
            href: "/rider/earnings",
          },
        ]}
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <DashCard title="Offers" meta={offers.length ? `${offers.length} waiting` : undefined}>
          <AnimatePresence initial={false}>
            {offers.map((job) => (
              <motion.article
                key={job.id}
                initial={reduce ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="border-b py-4 first:pt-0 last:border-0 last:pb-0"
              >
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h4 className="text-base font-bold">
                      {cityLabel(job.origin)} to {cityLabel(job.destination)}
                    </h4>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      <span className="capitalize">{job.kind.replaceAll("_", " ")}</span>,{" "}
                      <span className="font-mono">{job.trackingId}</span>
                    </p>
                  </div>
                  <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-gold-100 px-3 text-xs font-bold text-[#6b3f00] tabular-nums">
                    <Clock3 className="size-3.5" aria-hidden />
                    <Countdown expiresAt={job.offer_expires_at} now={now} />
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-[1.6fr_1fr] gap-2">
                  <button
                    onClick={() => void respond(job.id, true)}
                    disabled={
                      busy === job.id ||
                      Boolean(job.offer_expires_at && new Date(job.offer_expires_at).getTime() <= now)
                    }
                    className="h-12 rounded-full bg-blue-700 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    Accept job
                  </button>
                  <button
                    onClick={() => void respond(job.id, false)}
                    disabled={busy === job.id}
                    className="h-12 rounded-full border text-sm font-semibold hover:border-blue-500 disabled:opacity-50"
                  >
                    Decline
                  </button>
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
          {offers.length === 0 ? (
            <Quiet title="No offers waiting">
              {isOnline ? "Stay online and new offers will show here." : "Go online to get new work in your area."}
            </Quiet>
          ) : null}
        </DashCard>
        <DashCard title="In progress" tone="tile">
          {active.length ? (
            <ul className="space-y-2">
              {active.map((job) => (
                <li key={job.id}>
                  <Link
                    href={`/rider/deliver/${job.shipment_id}`}
                    className="flex min-h-16 items-center gap-3 rounded-[20px] border bg-card p-3 transition-colors hover:border-blue-500"
                  >
                    <span aria-hidden className="grid size-11 place-items-center rounded-full ink-panel">
                      <Navigation className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate">
                        {cityLabel(job.origin)} to {cityLabel(job.destination)}
                      </strong>
                      <span className="block truncate text-xs text-muted-foreground">
                        <span className="font-mono">{job.trackingId}</span>, {job.kind.replaceAll("_", " ")}
                      </span>
                    </span>
                    <ArrowUpRight className="size-5 text-blue-700 dark:text-highlight" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Quiet title="No active jobs">Jobs you accept show here with each pickup and delivery step.</Quiet>
          )}
        </DashCard>
      </div>
    </div>
  );
}
