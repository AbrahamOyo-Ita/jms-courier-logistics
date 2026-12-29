"use client";

import Link from "next/link";
import { Landmark, ShieldAlert } from "lucide-react";
import { dutiesDisclosure, type DutiesPayer } from "@/lib/customs/compliance";
import { formatMoney } from "@/lib/pricing/engine";

/** Duties and taxes disclosure, accepted with a checkbox before paying for an international shipment. */
export function DutiesNotice({
  payer,
  declaredMinor,
  currency,
  accepted,
  onAcceptedChange,
}: {
  payer: DutiesPayer;
  declaredMinor?: number;
  currency?: "NGN" | "GHS";
  accepted: boolean;
  onAcceptedChange: (v: boolean) => void;
}) {
  const d = dutiesDisclosure(payer);
  return (
    <section aria-labelledby="duties-title" className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-sm dark:border-blue-900 dark:bg-blue-950/30">
      <h4 id="duties-title" className="flex items-center gap-2 font-semibold text-navy-950 dark:text-white">
        <Landmark className="size-4 text-blue-700 dark:text-highlight" aria-hidden /> {d.title}
      </h4>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-700 dark:text-slate-200">
        {d.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      {declaredMinor !== undefined && currency ? (
        <p className="mt-2 text-slate-700 dark:text-slate-200">
          Declared value: <strong className="font-mono">{formatMoney(declaredMinor, currency)}</strong>
        </p>
      ) : null}
      <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
        More in{" "}
        <Link href="/support/customs/duties-and-taxes" className="font-semibold text-blue-700 dark:text-highlight underline">
          customs help
        </Link>
        .
      </p>
      <label className="mt-3 flex items-start gap-3 font-medium">
        <input type="checkbox" checked={accepted} onChange={(e) => onAcceptedChange(e.target.checked)} className="mt-0.5 size-4 accent-blue-700" />
        I understand duties and taxes are not included and may be charged before release.
      </label>
    </section>
  );
}

/** Shown instead of payment when a personal sender needs the identity check first. */
export function KycRequiredNotice({
  status,
  thresholdMinor,
  currency,
  returnTo,
}: {
  status: "none" | "pending" | "rejected" | "approved";
  thresholdMinor: number | null;
  currency: "NGN" | "GHS";
  returnTo: string;
}) {
  return (
    <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
      <p className="flex items-center gap-2 font-semibold">
        <ShieldAlert className="size-4" aria-hidden />
        {status === "pending" ? "Your identity check is being reviewed" : "A one-time identity check is needed"}
      </p>
      <p className="mt-1">
        Personal senders shipping abroad with a declared value above{" "}
        {thresholdMinor !== null ? formatMoney(thresholdMinor, currency) : "the limit"} verify their ID once.{" "}
        {status === "pending"
          ? "You can pay as soon as JMS approves it. Your booking is saved."
          : status === "rejected"
            ? "Your last check wasn't approved; see what to fix and send it again."
            : "It takes a few minutes. Your booking is saved while you do it."}
      </p>
      {status !== "pending" ? (
        <Link
          href={`/app/identity?next=${encodeURIComponent(returnTo)}`}
          className="mt-3 inline-flex h-10 items-center rounded-xl bg-navy-950 px-4 text-sm font-bold text-white"
        >
          Verify my ID
        </Link>
      ) : null}
    </div>
  );
}
