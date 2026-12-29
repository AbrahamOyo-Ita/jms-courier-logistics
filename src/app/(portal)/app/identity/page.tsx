import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Clock, ShieldAlert } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { IdentityForm } from "@/components/cases/identity-form";
import { Badge } from "@/components/ui/badge";
import { ID_TYPES } from "@/lib/customs/compliance";
import { formatMoney } from "@/lib/pricing/engine";
import { adminConfigured } from "@/server/auth/availability";
import { getPortalSession } from "@/server/auth/session";
import { adminDb } from "@/server/db";

export const metadata: Metadata = { title: "Identity check" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const session = await getPortalSession();
  const live = session.kind === "user" && adminConfigured();
  const [{ data: kyc }, { data: thresholds }] = live
    ? await Promise.all([
        adminDb().from("sender_kyc").select("status,id_type,id_number_last4,review_note,submitted_at,reviewed_at").eq("user_id", session.user.id).maybeSingle(),
        adminDb().from("compliance_settings").select("currency,kyc_threshold_minor,is_placeholder").order("currency"),
      ])
    : [{ data: null }, { data: [] }];
  const status = kyc?.status ?? "none";
  return (
    <BizPage
      icon={BadgeCheck}
      eyebrow="Account"
      title="Identity check"
      description="Personal senders verify their ID once before shipping high-value goods abroad. It helps customs clear your parcels and protects you from misuse of your account."
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
        <Panel>
          {status === "approved" ? (
            <div className="flex items-start gap-3 text-sm">
              <BadgeCheck className="size-6 text-green-700" aria-hidden />
              <div>
                <p className="font-semibold">You’re verified</p>
                <p className="text-muted-foreground">
                  {ID_TYPES.find((t) => t.value === kyc?.id_type)?.label} ending {kyc?.id_number_last4}. No further action needed.
                </p>
                {next ? (
                  <Link href={next.startsWith("/") && !next.startsWith("//") ? next : "/app"} className="mt-3 inline-flex h-10 items-center rounded-xl bg-blue-700 px-4 text-sm font-bold text-white">
                    Continue
                  </Link>
                ) : null}
              </div>
            </div>
          ) : status === "pending" ? (
            <div className="flex items-start gap-3 text-sm">
              <Clock className="size-6 text-amber-700" aria-hidden />
              <div>
                <p className="font-semibold">Being reviewed</p>
                <p className="text-muted-foreground">
                  Sent {new Date(kyc!.submitted_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}. We’ll notify you when it’s done.
                </p>
              </div>
            </div>
          ) : (
            <>
              {status === "rejected" ? (
                <p role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                  <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> We couldn’t verify your last submission: {kyc?.review_note}
                </p>
              ) : null}
              {live ? <IdentityForm next={next} /> : <p className="text-sm text-muted-foreground">Sign in to verify your identity.</p>}
            </>
          )}
        </Panel>
        <Panel title="When it's needed">
          <ul className="space-y-2 text-sm">
            <li>International shipments from a personal account with a declared value above:</li>
            {(thresholds ?? []).map((t) => (
              <li key={t.currency} className="font-mono font-semibold">
                {formatMoney(Number(t.kyc_threshold_minor), t.currency)}{" "}
                {t.is_placeholder ? <Badge variant="placeholder">[PLACEHOLDER: KYC threshold]</Badge> : null}
              </li>
            ))}
            <li className="pt-2 text-muted-foreground">Business accounts are verified as a company and don’t need this.</li>
          </ul>
          <Link href="/legal/privacy" className="mt-4 inline-block text-sm font-semibold text-blue-700 dark:text-highlight underline">
            How we protect your data
          </Link>
        </Panel>
      </div>
    </BizPage>
  );
}
