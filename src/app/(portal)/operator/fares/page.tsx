import type { Metadata } from "next";
import { Receipt } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { ActionForm } from "@/components/transport/action-form";
import { Chip, Empty } from "@/components/transport/chips";
import { NoOperator } from "@/components/transport/no-operator";
import { formatMoney } from "@/lib/pricing/engine";
import { describePolicy, type PolicyTier } from "@/lib/transport/fares";
import { proposeFareRule, updateLuggageTerms } from "@/server/actions/transport-ops";
import { adminDb } from "@/server/db";
import { currentOperator } from "@/server/transport/context";

export const metadata: Metadata = { title: "Fares" };

export default async function Page() {
  const op = await currentOperator();
  if (!op) return <NoOperator />;
  const db = adminDb();
  const [{ data: routes }, { data: fares }, { data: agreements }, { data: policies }] = await Promise.all([
    db
      .from("transport_routes")
      .select(
        "id,origin:terminals!transport_routes_origin_terminal_id_fkey(name),destination:terminals!transport_routes_destination_terminal_id_fkey(name),transport_services!inner(mode)",
      )
      .eq("is_active", true)
      .in("transport_services.mode", op.modes),
    db.from("fare_rules").select("*").eq("operator_id", op.orgId),
    db
      .from("operator_agreements")
      .select("mode,commission_bps,cancellation_policy_id")
      .eq("operator_id", op.orgId)
      .eq("status", "active"),
    db.from("transport_cancellation_policies").select("id,name,tiers").eq("is_active", true),
  ]);
  const routeMode = (r: { transport_services: unknown } | undefined) =>
    (r?.transport_services as { mode: string } | undefined)?.mode;
  const label = (r: { origin: unknown; destination: unknown }) =>
    `${(r.origin as { name: string }).name} → ${(r.destination as { name: string }).name}`;
  return (
    <BizPage
      icon={Receipt}
      eyebrow={op.name}
      title="Fares"
      description="Propose your fares and luggage charges per route. JMS confirms each fare before tickets go on sale. Commission and the cancellation policy come from your agreement with JMS."
    >
      {op.isAdmin && routes?.length ? (
        <Panel
          title="Propose a fare"
          description="Amounts in naira. Customers see the luggage allowance and extra-luggage charge before they pay."
        >
          <ActionForm
            action={proposeFareRule}
            hidden={{
              operatorId: op.orgId,
              currency: "NGN",
              confirmed: false,
            }}
            submitLabel="Send to JMS"
            fields={[
              {
                name: "routeId",
                label: "Route",
                type: "select",
                required: true,
                options: routes.map((r) => ({ value: r.id, label: label(r) })),
              },
              {
                name: "seatClass",
                label: "Cabin or seat class",
                type: "select",
                required: true,
                defaultValue: "standard",
                options: ["standard", "economy", "premium", "business"].map((c) => ({
                  value: c,
                  label: c[0]!.toUpperCase() + c.slice(1),
                })),
                hint: "Must match the class on your seat layout (flights use economy).",
              },
              { name: "adultFareMinor", label: "Adult fare (₦)", type: "money", required: true },
              {
                name: "childFareBps",
                label: "Child fare (% of adult)",
                type: "percent",
                defaultValue: 100,
                required: true,
              },
              { name: "infantFareMinor", label: "Infant fare (₦)", type: "money", defaultValue: 0, required: true },
              {
                name: "freeLuggageKg",
                label: "Free luggage per passenger (kg)",
                type: "number",
                defaultValue: 20,
                required: true,
              },
              {
                name: "excessLuggagePerKgMinor",
                label: "Extra luggage per kg (₦)",
                type: "money",
                defaultValue: 0,
                required: true,
              },
              {
                name: "maxLuggageKgPerPassenger",
                label: "Most luggage per passenger (kg, optional)",
                type: "number",
                hint: "Heavier goods are booked as cargo, separately.",
              },
            ]}
            tone="gold"
          />
        </Panel>
      ) : null}
      <Panel title="Your fares">
        {fares?.length ? (
          <ul className="divide-y text-sm">
            {fares.map((f) => {
              const r = (routes ?? []).find((x) => x.id === f.route_id);
              const agreement = (agreements ?? []).find((a) => a.mode === routeMode(r));
              const commission = f.commission_bps ?? agreement?.commission_bps;
              const policyId = f.cancellation_policy_id ?? agreement?.cancellation_policy_id;
              const policy = (policies ?? []).find((p) => p.id === policyId);
              return (
                <li key={f.id} className="py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <span>
                      <span className="font-semibold">
                        {r ? label(r) : "Route paused"} · {f.seat_class}
                      </span>
                      <span className="block text-muted-foreground">
                        Child {f.child_fare_bps / 100}% · infant {formatMoney(Number(f.infant_fare_minor), f.currency)}{" "}
                        · {f.free_luggage_kg} kg free, then{" "}
                        {formatMoney(Number(f.excess_luggage_per_kg_minor), f.currency)}
                        /kg{f.max_luggage_kg_per_passenger ? ` up to ${f.max_luggage_kg_per_passenger} kg` : ""}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        JMS commission{" "}
                        {commission != null ? `${commission / 100}%` : "set by your agreement (none active yet)"}
                        {" · "}
                        {policy
                          ? `${policy.name}: ${describePolicy(policy.tiers as PolicyTier[]).join(" · ")}`
                          : "Cancellation policy: the JMS default for this mode"}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="font-mono text-base font-bold">
                        {formatMoney(Number(f.adult_fare_minor), f.currency)}
                      </span>
                      <Chip tone={f.is_placeholder ? "warning" : "success"}>
                        {f.is_placeholder ? "Awaiting JMS" : "On sale"}
                      </Chip>
                    </span>
                  </div>
                  {op.isAdmin ? (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs font-semibold text-blue-700 dark:text-highlight">Luggage charges</summary>
                      <div className="mt-2 max-w-2xl">
                        <ActionForm
                          action={updateLuggageTerms}
                          hidden={{ fareRuleId: f.id }}
                          submitLabel="Save luggage charges"
                          tone="secondary"
                          fields={[
                            {
                              name: "freeLuggageKg",
                              label: "Free per passenger (kg)",
                              type: "number",
                              required: true,
                              defaultValue: f.free_luggage_kg,
                            },
                            {
                              name: "excessLuggagePerKgMinor",
                              label: `Extra per kg (${f.currency})`,
                              type: "money",
                              required: true,
                              defaultValue: Number(f.excess_luggage_per_kg_minor) / 100,
                            },
                            {
                              name: "maxLuggageKgPerPassenger",
                              label: "Most per passenger (kg, optional)",
                              type: "number",
                              defaultValue: f.max_luggage_kg_per_passenger ?? "",
                            },
                          ]}
                        />
                      </div>
                    </details>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty
            title="No fares yet"
            body="JMS opens routes; once a route is open you can propose your fare for it here."
          />
        )}
      </Panel>
    </BizPage>
  );
}
