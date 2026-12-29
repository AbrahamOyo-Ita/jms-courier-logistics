import type { Metadata } from "next";
import { Handshake } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { ActionForm } from "@/components/transport/action-form";
import { Chip, Empty } from "@/components/transport/chips";
import { PolicyForm } from "@/components/transport/policy-form";
import { PreviewNote } from "@/components/transport/preview-note";
import { formatMoney, type Currency } from "@/lib/pricing/engine";
import { describePolicy, type PolicyTier } from "@/lib/transport/fares";
import { MODES } from "@/lib/transport/modes";
import { PARTNER_TYPE_LABEL, type PartnerType } from "@/lib/transport/schemas";
import {
  saveAgreement,
  saveIntegration,
  saveServiceCharge,
  setSettlementCycle,
} from "@/server/actions/transport-admin";
import { adminDb } from "@/server/db";
import { INTEGRATION_PROVIDERS } from "@/server/transport/integrations";
import { FINANCE_PAGE_ROLES, TRANSPORT_PAGE_ROLES, transportStaffPage } from "@/server/transport/admin-page";

export const metadata: Metadata = { title: "Agreements, policies and charges" };

type Policy = {
  id: string;
  name: string;
  mode: string | null;
  country_code: string;
  tiers: PolicyTier[];
  refund_approval: "manual" | "auto";
  regulation_note: string | null;
  is_default: boolean;
  is_active: boolean;
};

/**
 * Client decisions §4, §5, §7, §8: operator agreements (commission per operator and
 * mode), cancellation and refund policies, service charges, settlement cycles and
 * partner integrations. All of it is data; nothing commercial is in code.
 */
export default async function Page() {
  const { live, managesMode, session } = await transportStaffPage([...TRANSPORT_PAGE_ROLES, ...FINANCE_PAGE_ROLES]);
  const header = {
    icon: Handshake,
    eyebrow: "JMS Logistics & Transport",
    title: "Agreements, policies and charges",
    description:
      "Commission is negotiated per operator. Policies decide refunds. Charges are shown to customers before payment. A trip can't be sold until its operator has an active agreement and a policy applies.",
  };
  if (!live)
    return (
      <BizPage {...header}>
        <PreviewNote />
      </BizPage>
    );
  const roles = session.ctx.roles;
  const isFinance = roles.some((r) => r === "super_admin" || r === "finance_officer");
  const myModes = MODES.filter(managesMode);
  const canAllModes = roles.some((r) => r === "super_admin" || r === "transport_manager");
  const db = adminDb();
  const [{ data: operators }, { data: agreements }, { data: policies }, { data: charges }, { data: integrations }] =
    await Promise.all([
      db
        .from("organizations")
        .select("id,name,status,transport_operators!inner(modes,partner_type,settlement_cycle)")
        .eq("kind", "transport_operator")
        .order("name"),
      db.from("operator_agreements").select("*").order("created_at", { ascending: false }),
      db.from("transport_cancellation_policies").select("*").order("name"),
      db.from("transport_service_charges").select("*").order("label"),
      db.from("transport_integrations").select("*"),
    ]);
  const policyName = new Map((policies ?? []).map((p) => [p.id, p.name as string]));
  const opName = new Map((operators ?? []).map((o) => [o.id, o.name as string]));
  const policyOptions = (policies ?? [])
    .filter((p) => p.is_active)
    .map((p) => ({ value: p.id, label: `${p.name} (${p.mode ?? "all modes"}, ${p.country_code})` }));
  return (
    <BizPage {...header}>
      <Panel
        title="Operator agreements"
        description="One active agreement per operator and mode. Activating a new one ends the old one; existing bookings keep the commission they were sold with."
      >
        {operators?.length ? (
          <div className="space-y-5">
            {operators.map((o) => {
              const t = o.transport_operators as unknown as {
                modes: string[];
                partner_type: PartnerType;
                settlement_cycle: string;
              };
              const mine = agreements?.filter((a) => a.operator_id === o.id) ?? [];
              const editable = t.modes.filter(managesMode);
              return (
                <section key={o.id} className="rounded-2xl border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold">
                      {o.name}{" "}
                      <span className="font-normal text-muted-foreground">
                        · {PARTNER_TYPE_LABEL[t.partner_type]} · {t.modes.join(", ")}
                      </span>
                    </h3>
                    <Chip tone={o.status === "approved" ? "success" : "warning"}>{o.status}</Chip>
                  </div>
                  {mine.length ? (
                    <ul className="mt-2 divide-y text-sm">
                      {mine.map((a) => (
                        <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                          <span>
                            {a.mode}: <span className="font-mono font-semibold">{a.commission_bps / 100}%</span>{" "}
                            commission ·{" "}
                            {a.cancellation_policy_id
                              ? policyName.get(a.cancellation_policy_id)
                              : "jurisdiction default policy"}{" "}
                            · from {a.effective_from}
                            {a.ends_on ? ` to ${a.ends_on}` : ""}
                            {a.notes ? <span className="block text-xs text-muted-foreground">{a.notes}</span> : null}
                          </span>
                          <Chip tone={a.status === "active" ? "success" : a.status === "ended" ? "neutral" : "warning"}>
                            {a.status}
                          </Chip>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-amber-800">No agreement yet: this operator can&apos;t sell.</p>
                  )}
                  {editable.length ? (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-sm font-semibold text-blue-700 dark:text-highlight">New agreement</summary>
                      <div className="mt-3">
                        <ActionForm
                          action={saveAgreement}
                          hidden={{ operatorId: o.id }}
                          submitLabel="Save agreement"
                          resetOnSuccess
                          fields={[
                            {
                              name: "mode",
                              label: "Mode",
                              type: "select",
                              required: true,
                              options: editable.map((m) => ({ value: m, label: m })),
                            },
                            {
                              name: "commissionBps",
                              label: "JMS commission (%)",
                              type: "percent",
                              required: true,
                              hint: "As negotiated with this operator.",
                            },
                            {
                              name: "cancellationPolicyId",
                              label: "Cancellation policy",
                              type: "select",
                              options: policyOptions,
                              hint: "Blank: the jurisdiction's default policy for the mode.",
                            },
                            {
                              name: "effectiveFrom",
                              label: "Effective from",
                              type: "date",
                              required: true,
                              defaultValue: new Date().toISOString().slice(0, 10),
                            },
                            { name: "endsOn", label: "Ends on (optional)", type: "date" },
                            { name: "notes", label: "Notes (contract reference, terms)", type: "textarea", wide: true },
                            {
                              name: "activate",
                              label: "Activate now (signed and confirmed)",
                              type: "checkbox",
                              wide: true,
                            },
                          ]}
                        />
                      </div>
                    </details>
                  ) : null}
                  {isFinance ? (
                    <div className="mt-3 max-w-md border-t pt-3">
                      <ActionForm
                        action={setSettlementCycle}
                        hidden={{ operatorId: o.id }}
                        submitLabel="Save cycle"
                        tone="secondary"
                        fields={[
                          {
                            name: "cycle",
                            label: "Settlement statements",
                            type: "select",
                            required: true,
                            defaultValue: t.settlement_cycle,
                            options: [
                              { value: "manual", label: "Prepared by finance" },
                              { value: "weekly", label: "Automatically, weekly" },
                              { value: "fortnightly", label: "Automatically, every two weeks" },
                              { value: "monthly", label: "Automatically, monthly" },
                            ],
                          },
                        ]}
                      />
                    </div>
                  ) : null}
                  {t.modes.some((m) => m !== "road") && editable.length ? (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-sm font-semibold text-blue-700 dark:text-highlight">
                        Partner integrations ({(integrations ?? []).filter((i) => i.operator_id === o.id).length})
                      </summary>
                      <ul className="mt-2 text-sm">
                        {(integrations ?? [])
                          .filter((i) => i.operator_id === o.id)
                          .map((i) => (
                            <li key={i.id} className="flex flex-wrap items-center gap-2 py-1">
                              {i.mode} · {i.purpose} · {i.provider}
                              {i.secret_env ? <span className="font-mono text-xs">({i.secret_env})</span> : null}
                              <Chip tone={i.status === "active" ? "success" : "neutral"}>{i.status}</Chip>
                              {i.last_error ? <span className="text-xs text-red-700">{i.last_error}</span> : null}
                            </li>
                          ))}
                      </ul>
                      <div className="mt-3">
                        <ActionForm
                          action={saveIntegration}
                          hidden={{ operatorId: o.id }}
                          submitLabel="Save integration"
                          tone="secondary"
                          fields={[
                            {
                              name: "mode",
                              label: "Mode",
                              type: "select",
                              required: true,
                              options: editable.map((m) => ({ value: m, label: m })),
                            },
                            {
                              name: "purpose",
                              label: "Purpose",
                              type: "select",
                              required: true,
                              options: [
                                { value: "status", label: "Trip or flight status" },
                                { value: "schedule", label: "Schedule import" },
                                { value: "booking", label: "Seat booking and ticketing" },
                              ],
                            },
                            {
                              name: "provider",
                              label: "Provider",
                              type: "select",
                              required: true,
                              options: INTEGRATION_PROVIDERS.map((p) => ({
                                value: p.id,
                                label: `${p.label}${p.implemented ? "" : " (no adapter yet)"}`,
                              })),
                            },
                            {
                              name: "secretEnv",
                              label: "Secret's environment variable",
                              placeholder: "e.g. PARTNER_ACME_API_KEY",
                            },
                            {
                              name: "config",
                              label: "Settings (JSON, no secrets)",
                              type: "textarea",
                              placeholder: '{"airline_code": "XY"}',
                              wide: true,
                            },
                            {
                              name: "status",
                              label: "Status",
                              type: "select",
                              required: true,
                              defaultValue: "inactive",
                              options: [
                                { value: "inactive", label: "Inactive" },
                                { value: "testing", label: "Testing" },
                                { value: "active", label: "Active" },
                              ],
                            },
                          ]}
                        />
                        <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">
                          {INTEGRATION_PROVIDERS.map((p) => (
                            <li key={p.id}>
                              <span className="font-semibold">{p.label}:</span> {p.note}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </details>
                  ) : null}
                </section>
              );
            })}
          </div>
        ) : (
          <Empty title="No operators yet" body="Operators appear here once they apply or JMS creates them." />
        )}
      </Panel>

      <Panel
        title="Cancellation and refund policies"
        description="Applied in this order: a fare's own policy, the operator agreement's policy, then the default for the mode and country."
      >
        {policies?.length ? (
          <ul className="divide-y">
            {(policies as Policy[]).map((p) => (
              <li key={p.id} className="py-3">
                <div className="flex flex-wrap items-start justify-between gap-2 text-sm">
                  <span>
                    <span className="font-semibold">{p.name}</span>{" "}
                    <span className="text-muted-foreground">
                      · {p.mode ?? "all modes"} · {p.country_code} · refunds{" "}
                      {p.refund_approval === "auto" ? "automatic" : "need approval"}
                    </span>
                    <span className="block text-xs text-muted-foreground">{describePolicy(p.tiers).join(" · ")}</span>
                  </span>
                  <span className="flex gap-1.5">
                    {p.is_default ? <Chip tone="info">Default</Chip> : null}
                    <Chip tone={p.is_active ? "success" : "neutral"}>{p.is_active ? "Active" : "Off"}</Chip>
                  </span>
                </div>
                {!p.mode || managesMode(p.mode) ? (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-semibold text-blue-700 dark:text-highlight">Edit</summary>
                    <div className="mt-2">
                      <PolicyForm policy={p} modes={myModes} canAllModes={canAllModes} />
                    </div>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-amber-800">No policies yet: nothing can be sold until one applies.</p>
        )}
        {myModes.length ? (
          <details className="mt-4 border-t pt-4">
            <summary className="cursor-pointer text-sm font-semibold text-blue-700 dark:text-highlight">New policy</summary>
            <div className="mt-3">
              <PolicyForm modes={myModes} canAllModes={canAllModes} />
            </div>
          </details>
        ) : null}
      </Panel>

      <Panel
        title="Service charges"
        description="JMS revenue, shown as their own line before payment. Refundable charges go back with a full cancellation; others only when the operator or JMS cancels."
      >
        {charges?.length ? (
          <ul className="divide-y text-sm">
            {charges.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span>
                  <span className="font-semibold">{c.label}</span>{" "}
                  <span className="text-muted-foreground">
                    · {c.flat_minor ? `${formatMoney(Number(c.flat_minor), c.currency as Currency)} per ${c.per}` : ""}
                    {c.flat_minor && c.percent_bps ? " + " : ""}
                    {c.percent_bps ? `${c.percent_bps / 100}% of fare` : ""} · {c.mode ?? "all modes"} ·{" "}
                    {c.country_code}
                    {c.operator_id ? ` · ${opName.get(c.operator_id)}` : ""} ·{" "}
                    {c.refundable ? "refundable" : "not refundable"}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <Chip tone={c.is_active ? "success" : "neutral"}>{c.is_active ? "Active" : "Off"}</Chip>
                  <ActionForm
                    action={saveServiceCharge}
                    hidden={{
                      id: c.id,
                      label: c.label,
                      mode: c.mode ?? "",
                      countryCode: c.country_code,
                      operatorId: c.operator_id ?? "",
                      currency: c.currency,
                      flatMinor: Number(c.flat_minor),
                      percentBps: c.percent_bps,
                      per: c.per,
                      refundable: c.refundable,
                      isActive: !c.is_active,
                    }}
                    submitLabel={c.is_active ? "Switch off" : "Switch on"}
                    tone="secondary"
                  />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No service charges. Customers pay the fare and any extra luggage only.
          </p>
        )}
        <details className="mt-4 border-t pt-4">
          <summary className="cursor-pointer text-sm font-semibold text-blue-700 dark:text-highlight">New charge</summary>
          <div className="mt-3">
            <ActionForm
              action={saveServiceCharge}
              submitLabel="Save charge"
              resetOnSuccess
              fields={[
                { name: "label", label: "Label customers see", required: true, placeholder: "e.g. Booking fee" },
                {
                  name: "currency",
                  label: "Currency",
                  type: "select",
                  required: true,
                  defaultValue: "NGN",
                  options: [
                    { value: "NGN", label: "NGN" },
                    { value: "GHS", label: "GHS" },
                  ],
                },
                { name: "flatMinor", label: "Flat amount", type: "money" },
                { name: "percentBps", label: "Percentage of fare", type: "percent" },
                {
                  name: "per",
                  label: "Charged per",
                  type: "select",
                  required: true,
                  defaultValue: "booking",
                  options: [
                    { value: "booking", label: "Booking" },
                    { value: "passenger", label: "Passenger" },
                  ],
                },
                {
                  name: "mode",
                  label: "Mode",
                  type: "select",
                  options: MODES.map((m) => ({ value: m, label: m })),
                  hint: "Blank: all modes.",
                },
                { name: "countryCode", label: "Country (ISO code)", defaultValue: "NG" },
                {
                  name: "operatorId",
                  label: "Only for one operator",
                  type: "select",
                  options: (operators ?? []).map((o) => ({ value: o.id, label: o.name })),
                },
                {
                  name: "refundable",
                  label: "Refund it when a customer cancels the whole booking",
                  type: "checkbox",
                  wide: true,
                },
                { name: "isActive", label: "Active", type: "checkbox", defaultValue: true },
              ]}
            />
          </div>
        </details>
      </Panel>
    </BizPage>
  );
}
