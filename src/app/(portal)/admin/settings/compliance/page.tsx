import { Scale } from "lucide-react";

import { CounterMethodsForm, FeeRuleForm, ThresholdForm } from "@/components/admin/compliance-settings";
import { BizPage, Panel } from "@/components/biz/biz-shell";
import { Badge } from "@/components/ui/badge";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

export const metadata = { title: "Compliance and fees" };

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "finance_officer"]);
  const live = session.kind === "user" && adminConfigured();
  const [{ data: fees }, { data: thresholds }, { data: counter }] = live
    ? await Promise.all([
        adminDb().from("buy_ship_fee_rules").select("*").order("currency"),
        adminDb().from("compliance_settings").select("*").order("currency"),
        adminDb().from("counter_payment_methods").select("method,is_enabled,is_placeholder"),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const superAdmin = session.ctx.roles.includes("super_admin");
  return (
    <BizPage icon={Scale} eyebrow="Settings" title="Compliance and fees" description="Business rules the client must confirm. Until a value is confirmed it is a placeholder: Buy & Ship quotes stay blocked, and the identity threshold applies at its placeholder value.">
      <div className="grid gap-4 lg:grid-cols-2">
        {(fees ?? []).map((f) => (
          <Panel key={f.currency} title={`Buy & Ship service fee · ${f.currency}`} action={f.is_placeholder ? <Badge variant="warning">Not confirmed yet</Badge> : null} description="Fee = the larger of the minimum and the percentage of item cost, plus the flat fee.">
            <FeeRuleForm currency={f.currency} percentBps={f.percent_bps} minFeeMinor={Number(f.min_fee_minor)} flatFeeMinor={Number(f.flat_fee_minor)} placeholder={f.is_placeholder} />
          </Panel>
        ))}
        {superAdmin
          ? (thresholds ?? []).map((t) => (
              <Panel key={t.currency} title={`Sender identity check · ${t.currency}`} action={t.is_placeholder ? <Badge variant="warning">Not confirmed yet</Badge> : null} description="Personal senders shipping abroad with a declared value above this verify their ID once.">
                <ThresholdForm currency={t.currency} thresholdMinor={Number(t.kyc_threshold_minor)} placeholder={t.is_placeholder} />
              </Panel>
            ))
          : null}
        {superAdmin && counter?.length ? (
          <Panel title="Counter payments" action={counter.some((c) => c.is_placeholder) ? <Badge variant="warning">Not confirmed yet</Badge> : null} description="How staff may take money when they book a walk-in customer. With none chosen, walk-in booking is off.">
            <CounterMethodsForm accepted={counter.filter((c) => c.is_enabled).map((c) => c.method)} />
          </Panel>
        ) : null}
      </div>
      {!live ? <Panel><p className="text-sm text-muted-foreground">Connect Supabase to edit these settings.</p></Panel> : null}
    </BizPage>
  );
}
