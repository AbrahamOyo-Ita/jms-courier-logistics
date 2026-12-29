"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bike, Building2, Clock3, Truck, X } from "lucide-react";
import { majorToMinor } from "@/lib/finance/reconcile";
import { formatMoney } from "@/lib/pricing/engine";
import { cancelJob, dispatchJob } from "@/server/actions/admin-dispatch";
import { SelectField } from "@/components/ui/form-fields";
import { reasonDialog } from "@/components/ui/confirm-dialog";

type Currency = "NGN" | "GHS";
export type DispatchJob = {
  id: string;
  kind: "pickup" | "delivery" | "line_haul";
  status: string;
  assignee: string;
  assigneeType: "rider" | "partner";
  commission_minor: number | null;
  commission_currency: Currency | null;
  offer_expires_at: string | null;
  created_at: string;
};
export type DispatchOption = { id: string; name: string; detail?: string };

const KIND_LABEL = { pickup: "Pickup", delivery: "Last-mile delivery", line_haul: "Line haul" } as const;
const STATUS_TONE: Record<string, string> = {
  assigned: "bg-amber-50 text-amber-800",
  in_progress: "bg-blue-50 text-blue-800",
  completed: "bg-green-50 text-green-800",
  cancelled: "bg-slate-100 text-slate-600",
};

/** Ops: offer, reassign and cancel the rider and partner jobs for one shipment. */
export function DispatchPanel({
  shipmentId,
  jobs,
  riders,
  partners,
  currency,
  closed,
}: {
  shipmentId: string;
  jobs: DispatchJob[];
  riders: DispatchOption[];
  partners: DispatchOption[];
  currency: Currency;
  closed: boolean;
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [kind, setKind] = React.useState<DispatchJob["kind"]>("delivery");
  const [type, setType] = React.useState<"rider" | "partner">("rider");
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const effectiveType = kind === "line_haul" ? "partner" : type;
  const options = effectiveType === "rider" ? riders : partners;
  const now = Date.now();

  function submit(form: FormData) {
    const commissionMinor = majorToMinor(String(form.get("commission") ?? "0") || "0");
    if (commissionMinor === null || commissionMinor < 0) {
      setMessage({ ok: false, text: "Enter the commission as a number with up to two decimals." });
      return;
    }
    start(async () => {
      const r = await dispatchJob({
        shipmentId,
        kind,
        assignee: { type: effectiveType, id: String(form.get("assignee")) },
        commissionMinor,
        currency,
        offerMinutes: Number(form.get("offer")),
      });
      setMessage({ ok: r.ok, text: r.message });
      if (r.ok) router.refresh();
    });
  }

  async function cancel(jobId: string) {
    const reason = await reasonDialog({
      title: "Cancel this job?",
      description: "The rider or partner is told straight away.",
      label: "Why is it being cancelled?",
      confirmLabel: "Cancel job",
      danger: true,
    });
    if (!reason) return;
    start(async () => {
      const r = await cancelJob({ jobId, reason });
      setMessage({ ok: r.ok, text: r.message });
      if (r.ok) router.refresh();
    });
  }

  return (
    <section aria-labelledby="dispatch" className="rounded-[24px] border bg-card p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
          <Truck className="size-5" aria-hidden />
        </span>
        <div>
          <h3 id="dispatch" className="font-display text-lg font-bold">
            Dispatch
          </h3>
          <p className="text-sm text-muted-foreground">
            Offer this shipment&apos;s pickup, delivery or line haul to an approved rider or partner. Reassigning
            cancels the previous offer.
          </p>
        </div>
      </div>

      {jobs.length > 0 && (
        <ul className="mt-5 divide-y rounded-2xl border">
          {jobs.map((job) => {
            const expired =
              job.status === "assigned" && job.offer_expires_at && new Date(job.offer_expires_at).getTime() < now;
            const open = ["open", "assigned", "in_progress"].includes(job.status);
            return (
              <li key={job.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
                <span className="grid size-9 place-items-center rounded-full bg-slate-100 text-slate-700">
                  {job.assigneeType === "rider" ? (
                    <Bike className="size-4" aria-hidden />
                  ) : (
                    <Building2 className="size-4" aria-hidden />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {KIND_LABEL[job.kind]} · {job.assignee}
                  </p>
                  <p className="text-muted-foreground">
                    {job.commission_minor && job.commission_currency
                      ? `Commission ${formatMoney(job.commission_minor, job.commission_currency)}`
                      : "No commission set"}
                    {job.offer_expires_at && job.status === "assigned"
                      ? ` · offer ${expired ? "expired" : "ends"} ${new Date(job.offer_expires_at).toLocaleString("en-GB")}`
                      : ""}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-bold ${expired ? "bg-red-50 text-red-700" : (STATUS_TONE[job.status] ?? "bg-slate-100")}`}
                >
                  {expired ? "Offer expired" : job.status.replace("_", " ")}
                </span>
                {open && !closed && (
                  <button
                    type="button"
                    onClick={() => cancel(job.id)}
                    disabled={pending}
                    className="inline-flex h-9 items-center gap-1 rounded-full border px-3 text-xs font-semibold hover:bg-slate-50"
                  >
                    <X className="size-3.5" aria-hidden /> Cancel
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {closed ? (
        <p className="mt-4 text-sm text-muted-foreground">This shipment is closed, so no new jobs can be offered.</p>
      ) : (
        <form action={submit} className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr_150px_150px_auto] lg:items-end">
          <label className="text-sm font-medium">
            Job
            <SelectField
              value={kind}
              onChange={(e) => setKind(e.target.value as DispatchJob["kind"])}
              className="mt-1 h-11 w-full rounded-xl border bg-background px-3"
            >
              <option value="pickup">Pickup</option>
              <option value="delivery">Last-mile delivery</option>
              <option value="line_haul">Line haul (partner)</option>
            </SelectField>
          </label>
          <label className="text-sm font-medium">
            Assign to
            <SelectField
              value={effectiveType}
              disabled={kind === "line_haul"}
              onChange={(e) => setType(e.target.value as "rider" | "partner")}
              className="mt-1 h-11 w-full rounded-xl border bg-background px-3 disabled:opacity-60"
            >
              <option value="rider">Rider</option>
              <option value="partner">Partner company</option>
            </SelectField>
          </label>
          <label className="text-sm font-medium">
            {effectiveType === "rider" ? "Approved rider" : "Approved partner"}
            <SelectField name="assignee" required className="mt-1 h-11 w-full rounded-xl border bg-background px-3">
              <option value="">{options.length ? "Choose…" : "None approved yet"}</option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                  {o.detail ? ` · ${o.detail}` : ""}
                </option>
              ))}
            </SelectField>
          </label>
          <label className="text-sm font-medium">
            Commission ({currency})
            <input
              name="commission"
              inputMode="decimal"
              placeholder="0.00"
              className="mt-1 h-11 w-full rounded-xl border bg-background px-3 font-mono"
            />
          </label>
          <label className="text-sm font-medium">
            <span className="inline-flex items-center gap-1">
              <Clock3 className="size-3.5" aria-hidden /> Offer window
            </span>
            <SelectField name="offer" defaultValue="15" className="mt-1 h-11 w-full rounded-xl border bg-background px-3">
              <option value="5">5 minutes</option>
              <option value="15">15 minutes</option>
              <option value="60">1 hour</option>
              <option value="240">4 hours</option>
              <option value="1440">24 hours</option>
            </SelectField>
          </label>
          <button
            disabled={pending || options.length === 0}
            className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50"
          >
            {pending ? "Sending…" : "Offer job"}
          </button>
        </form>
      )}
      {message && (
        <p role="status" className={`mt-3 text-sm ${message.ok ? "text-green-700" : "text-red-700"}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}
