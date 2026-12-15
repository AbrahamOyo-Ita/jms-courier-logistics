"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Bike, Clock3, MapPinned, Radio, Wallet } from "lucide-react";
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
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <motion.header
        initial={reduce ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-[28px] bg-[#071c45] p-7 text-white sm:p-9"
      >
        <div className="pointer-events-none absolute -top-24 -right-20 size-80 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]">
              <Bike className="size-6" />
            </span>
            <p className="text-xs font-bold tracking-[.18em] text-[#efc273] uppercase">Rider workspace</p>
            <h2 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Your day on the move.</h2>
            <p className="mt-2 max-w-lg text-sm leading-6 text-[#c2d0ed]">
              Manage offers, complete deliveries and keep customers updated while JMS is open.
            </p>
          </div>
          <button
            onClick={() => void toggle()}
            disabled={busy === "presence" || !riderId}
            className={`inline-flex h-12 items-center gap-3 rounded-2xl px-5 text-sm font-bold transition-colors disabled:opacity-50 ${isOnline ? "bg-emerald-400 text-[#06243a]" : "bg-white/10 text-white hover:bg-white/20"}`}
            aria-pressed={isOnline}
          >
            <span className={`size-2.5 rounded-full ${isOnline ? "animate-pulse bg-emerald-900" : "bg-slate-400"}`} />
            {isOnline ? "Online for jobs" : "Go online"}
          </button>
        </div>
      </motion.header>
      {alertCount > 0 && (
        <p role="status" className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
          Job updates received. Your list has refreshed.
        </p>
      )}
      {message && (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {message}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Active jobs" value={active.length} icon={MapPinned} />
        <Metric label="Offers" value={offers.length} icon={Clock3} />
        <Link
          href="/rider/earnings"
          className="flex items-center justify-between rounded-[22px] border bg-card p-5 shadow-sm transition-colors hover:border-blue-400"
        >
          <span>
            <Wallet className="mb-3 size-5 text-blue-700" />
            <strong className="block font-display text-lg">Earnings</strong>
            <span className="text-xs text-muted-foreground">History and payouts</span>
          </span>
          <ArrowUpRight className="size-5 text-blue-700" />
        </Link>
      </div>
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-bold">Offers to review</h3>
          <span className="text-xs text-muted-foreground">{offers.length} waiting</span>
        </div>
        <AnimatePresence>
          {offers.map((job, index) => (
            <motion.article
              key={job.id}
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ delay: reduce ? 0 : index * 0.05 }}
              className="rounded-[24px] border bg-card p-5 shadow-sm sm:p-6"
            >
              <div className="flex flex-wrap justify-between gap-3">
                <div>
                  <p className="text-xs font-bold tracking-wider text-blue-700 uppercase">
                    {job.kind.replaceAll("_", " ")} offer
                  </p>
                  <h4 className="mt-1 font-display text-lg font-bold">
                    {job.origin} → {job.destination}
                  </h4>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">{job.trackingId}</p>
                </div>
                <span className="inline-flex h-8 items-center gap-1 rounded-full bg-amber-50 px-3 text-xs font-bold text-amber-900">
                  <Clock3 className="size-3.5" />
                  <Countdown expiresAt={job.offer_expires_at} now={now} />
                </span>
              </div>
              <div className="mt-5 flex flex-wrap gap-2 border-t pt-4">
                <button
                  onClick={() => void respond(job.id, true)}
                  disabled={
                    busy === job.id || Boolean(job.offer_expires_at && new Date(job.offer_expires_at).getTime() <= now)
                  }
                  className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50"
                >
                  Accept job
                </button>
                <button
                  onClick={() => void respond(job.id, false)}
                  disabled={busy === job.id}
                  className="h-11 rounded-xl border px-5 text-sm font-semibold disabled:opacity-50"
                >
                  Decline
                </button>
              </div>
            </motion.article>
          ))}
        </AnimatePresence>
        {offers.length === 0 && <Empty text="No offers waiting. Go online to receive new work in your service area." />}
      </section>
      <section className="space-y-3">
        <h3 className="font-display text-xl font-bold">In progress</h3>
        {active.map((job) => (
          <Link
            key={job.id}
            href={`/rider/deliver/${job.shipment_id}`}
            className="group flex flex-wrap items-center gap-4 rounded-[24px] border bg-card p-5 shadow-sm transition-all hover:border-blue-400 hover:shadow-md"
          >
            <span className="grid size-12 place-items-center rounded-2xl bg-blue-50 text-blue-700">
              <Radio className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block font-display text-lg">
                {job.origin} → {job.destination}
              </strong>
              <span className="font-mono text-xs text-muted-foreground">
                {job.trackingId} · {job.kind.replaceAll("_", " ")}
              </span>
            </span>
            <ArrowUpRight className="size-5 text-blue-700 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
          </Link>
        ))}
        {active.length === 0 && <Empty text="Accepted jobs will appear here with pickup and delivery steps." />}
      </section>
    </div>
  );
}

function Metric({ label, value, icon: Icon }: { label: string; value: number; icon: typeof MapPinned }) {
  return (
    <div className="rounded-[22px] border bg-card p-5 shadow-sm">
      <Icon className="mb-3 size-5 text-blue-700" />
      <p className="text-xs font-semibold text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold">{value}</p>
    </div>
  );
}
function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-[22px] border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}
