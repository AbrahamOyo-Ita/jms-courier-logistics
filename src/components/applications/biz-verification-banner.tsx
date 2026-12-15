import Link from "next/link";
import { ShieldAlert } from "lucide-react";

import type { ApprovalStatus } from "@/lib/auth/access";

/** Shown across the merchant portal until JMS verifies the business. */
export function BizVerificationBanner({ status }: { status: ApprovalStatus | undefined }) {
  if (status === "approved") return null;
  const text =
    status === "submitted"
      ? "Your business documents are being reviewed. Shipments, wallet, bulk upload and API open once you're verified."
      : status === "rejected"
        ? "The JMS team asked for changes to your business verification."
        : status === "suspended"
          ? "Your business account is suspended. Contact JMS to resolve it."
          : "Verify your business to unlock shipments, the business wallet, bulk upload and API access.";
  return (
    <div
      role="status"
      className="mb-6 flex flex-col gap-3 rounded-[20px] border border-warning/40 bg-gold-100 p-4 text-sm text-navy-950 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="flex items-start gap-2">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-[#8a4b00]" aria-hidden />
        {text}
      </p>
      {status !== "submitted" && status !== "suspended" ? (
        <Link
          href="/biz/verification"
          className="shrink-0 rounded-full bg-navy-950 px-4 py-2 font-semibold text-white hover:bg-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
        >
          {status === "rejected" ? "See what's needed" : "Verify now"}
        </Link>
      ) : null}
    </div>
  );
}
