import type { Metadata } from "next";
import { Route } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { ActionForm } from "@/components/transport/action-form";
import { Chip, Empty } from "@/components/transport/chips";
import { DocViewButton } from "@/components/transport/doc-view-button";
import { DocumentUpload } from "@/components/transport/document-upload";
import { ApprovalChip } from "@/components/transport/chips";
import { PreviewNote } from "@/components/transport/preview-note";
import { formatMoney } from "@/lib/pricing/engine";
import { MODES, MODE_META, isMode } from "@/lib/transport/modes";
import {
  saveFareRuleAsStaff,
  saveTerminal,
  saveTransportRoute,
  toggleTransportRoute,
} from "@/server/actions/transport-admin";
import { adminDb } from "@/server/db";
import { TRANSPORT_PAGE_ROLES, transportStaffPage } from "@/server/transport/admin-page";

export const metadata: Metadata = { title: "Terminals, routes and fares" };

export default async function Page() {
  const { live, managesMode } = await transportStaffPage(TRANSPORT_PAGE_ROLES);
  const header = {
    icon: Route,
    eyebrow: "JMS Logistics & Transport",
    title: "Terminals, routes and fares",
    description:
      "Parks, jetties and airports; the routes between them; and each operator's fare. Routes open only once their service is live and their permits are verified. A fare is sold only after JMS confirms it.",
  };
  if (!live)
    return (
      <BizPage {...header}>
        <PreviewNote />
      </BizPage>
    );
  const db = adminDb();
  const [
    { data: terminals },
    { data: routes },
    { data: fares },
    { data: cities },
    { data: services },
    { data: operators },
    { data: agreements },
    { data: policies },
    { data: routeDocTypes },
  ] = await Promise.all([
    db.from("terminals").select("id,mode,name,city_id,address,code,is_active").order("name"),
    db
      .from("transport_routes")
      .select("id,service_id,origin_terminal_id,destination_terminal_id,distance_km,duration_minutes,is_active")
      .order("created_at"),
    db.from("fare_rules").select("*").order("updated_at", { ascending: false }),
    db.from("cities").select("id,name,country_code").order("name"),
    db.from("transport_services").select("id,mode,name,country_code"),
    db.from("organizations").select("id,name").eq("kind", "transport_operator"),
    db.from("operator_agreements").select("operator_id,mode,commission_bps").eq("status", "active"),
    db.from("transport_cancellation_policies").select("id,name,mode").eq("is_active", true).order("name"),
    db
      .from("transport_required_documents")
      .select("kind,label,expires,mode,country_code")
      .eq("subject_type", "route")
      .eq("is_active", true),
  ]);
  const routeIds = (routes ?? []).map((r) => r.id);
  const { data: routeDocs } = routeIds.length
    ? await db
        .from("transport_documents")
        .select("id,subject_id,kind,status,expires_on")
        .eq("subject_type", "route")
        .in("subject_id", routeIds)
        .order("created_at", { ascending: false })
    : { data: [] as { id: string; subject_id: string; kind: string; status: string; expires_on: string | null }[] };
  const agreementFor = (operatorId: string, mode?: string) =>
    (agreements ?? []).find((a) => a.operator_id === operatorId && a.mode === mode);
  const term = new Map((terminals ?? []).map((t) => [t.id, t]));
  const city = new Map((cities ?? []).map((c) => [c.id, c.name]));
  const opName = new Map((operators ?? []).map((o) => [o.id, o.name]));
  const service = new Map((services ?? []).map((s) => [s.id, s]));
  const routeLabel = (id: string) => {
    const r = (routes ?? []).find((x) => x.id === id);
    return r
      ? `${term.get(r.origin_terminal_id)?.name ?? "?"} → ${term.get(r.destination_terminal_id)?.name ?? "?"}`
      : "Unknown route";
  };
  const myModes = MODES.filter(managesMode);
  return (
    <BizPage {...header}>
      <Panel title="Terminals" description="Where trips leave from and arrive at.">
        {terminals?.length ? (
          <ul className="divide-y text-sm">
            {terminals.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span>
                  <span className="font-semibold">{t.name}</span>{" "}
                  {t.code ? <span className="font-mono text-xs">({t.code})</span> : null}
                  <span className="block text-muted-foreground">
                    {city.get(t.city_id) ?? t.city_id} · {t.address}
                  </span>
                </span>
                <Chip tone="neutral">{MODE_META[isMode(t.mode) ? t.mode : "road"].terminal}</Chip>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No terminals yet" body="Add the parks, jetties or airports JMS will sell trips from." />
        )}
        {myModes.length ? (
          <details className="mt-4 border-t pt-4">
            <summary className="cursor-pointer text-sm font-semibold text-blue-700 dark:text-highlight">Add a terminal</summary>
            <div className="mt-3">
              <ActionForm
                action={saveTerminal}
                submitLabel="Add terminal"
                resetOnSuccess
                fields={[
                  {
                    name: "mode",
                    label: "Mode",
                    type: "select",
                    required: true,
                    options: myModes.map((m) => ({ value: m, label: MODE_META[m].label })),
                  },
                  { name: "name", label: "Name", required: true, placeholder: "e.g. Jibowu Motor Park" },
                  {
                    name: "cityId",
                    label: "City",
                    type: "select",
                    required: true,
                    options: (cities ?? []).map((c) => ({ value: c.id, label: `${c.name} (${c.country_code})` })),
                  },
                  { name: "address", label: "Address", required: true },
                  { name: "code", label: "Short code (optional)", placeholder: "e.g. LOS" },
                  { name: "hours", label: "Opening hours (optional)" },
                  { name: "lat", label: "Latitude (optional)", type: "number" },
                  { name: "lng", label: "Longitude (optional)", type: "number" },
                ]}
              />
            </div>
          </details>
        ) : null}
      </Panel>

      <Panel title="Routes">
        {routes?.length ? (
          <ul className="divide-y text-sm">
            {routes.map((r) => {
              const s = service.get(r.service_id);
              return (
                <li key={r.id} className="py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span>
                      <span className="font-semibold">{routeLabel(r.id)}</span>
                      <span className="block text-muted-foreground">
                        {s?.name} · {r.distance_km ? `${r.distance_km} km · ` : ""}
                        {Math.floor(r.duration_minutes / 60)}h {r.duration_minutes % 60}m
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <Chip tone={r.is_active ? "success" : "neutral"}>{r.is_active ? "Open" : "Paused"}</Chip>
                      {s && managesMode(s.mode) ? (
                        <ActionForm
                          action={toggleTransportRoute}
                          hidden={{ id: r.id, active: !r.is_active }}
                          submitLabel={r.is_active ? "Pause" : "Open"}
                          tone="secondary"
                        />
                      ) : null}
                    </span>
                  </div>
                  {(() => {
                    const needed = (routeDocTypes ?? []).filter(
                      (d) => d.mode === s?.mode && d.country_code === s?.country_code,
                    );
                    const held = (routeDocs ?? []).filter((d) => d.subject_id === r.id);
                    if (!needed.length && !held.length) return null;
                    return (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-xs font-semibold text-blue-700 dark:text-highlight">
                          Route permits ({held.filter((d) => d.status === "accepted").length}/{needed.length} verified)
                        </summary>
                        <ul className="mt-2 space-y-1.5 text-xs">
                          {held.map((d) => (
                            <li key={d.id} className="flex flex-wrap items-center gap-2">
                              {needed.find((n) => n.kind === d.kind)?.label ?? d.kind}
                              {d.expires_on ? ` · expires ${d.expires_on}` : ""}
                              <ApprovalChip status={d.status} />
                              <DocViewButton id={d.id} />
                            </li>
                          ))}
                        </ul>
                        {s && managesMode(s.mode) && needed.length ? (
                          <div className="mt-3">
                            <DocumentUpload
                              subjectType="route"
                              subjectId={r.id}
                              kinds={needed.map((n) => ({ kind: n.kind, label: n.label, expires: n.expires }))}
                            />
                            <p className="mt-1 text-xs text-muted-foreground">
                              Uploaded permits are verified on the Operators &amp; drivers page.
                            </p>
                          </div>
                        ) : null}
                      </details>
                    );
                  })()}
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty title="No routes yet" body="Add terminals first, then connect them with routes." />
        )}
        {myModes.length && (terminals?.length ?? 0) > 1 ? (
          <details className="mt-4 border-t pt-4">
            <summary className="cursor-pointer text-sm font-semibold text-blue-700 dark:text-highlight">Add a route</summary>
            <div className="mt-3">
              <ActionForm
                action={saveTransportRoute}
                submitLabel="Add route"
                resetOnSuccess
                fields={[
                  {
                    name: "serviceId",
                    label: "Service",
                    type: "select",
                    required: true,
                    options: (services ?? [])
                      .filter((s) => managesMode(s.mode))
                      .map((s) => ({ value: s.id, label: s.name })),
                  },
                  {
                    name: "originTerminalId",
                    label: "From",
                    type: "select",
                    required: true,
                    options: (terminals ?? []).map((t) => ({ value: t.id, label: `${t.name} (${t.mode})` })),
                  },
                  {
                    name: "destinationTerminalId",
                    label: "To",
                    type: "select",
                    required: true,
                    options: (terminals ?? []).map((t) => ({ value: t.id, label: `${t.name} (${t.mode})` })),
                  },
                  { name: "distanceKm", label: "Distance (km, optional)", type: "number" },
                  { name: "durationMinutes", label: "Scheduled duration (minutes)", type: "number", required: true },
                ]}
              />
            </div>
          </details>
        ) : null}
      </Panel>

      <Panel
        title="Fares"
        description="Operators propose; JMS confirms. Commission comes from the operator's agreement and the refund policy from the agreement or the jurisdiction default, unless a fare overrides them. Unconfirmed fares can't be sold."
      >
        {fares?.length ? (
          <ul className="divide-y text-sm">
            {fares.map((f) => {
              const r = (routes ?? []).find((x) => x.id === f.route_id);
              const mode = r ? service.get(r.service_id)?.mode : undefined;
              return (
                <li key={f.id} className="py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <span>
                      <span className="font-semibold">
                        {opName.get(f.operator_id)} · {routeLabel(f.route_id)}
                      </span>
                      <span className="block text-muted-foreground">
                        Child {f.child_fare_bps / 100}% · infant {formatMoney(Number(f.infant_fare_minor), f.currency)}{" "}
                        · {f.free_luggage_kg} kg free, then{" "}
                        {formatMoney(Number(f.excess_luggage_per_kg_minor), f.currency)}/kg
                        {f.max_luggage_kg_per_passenger ? ` (up to ${f.max_luggage_kg_per_passenger} kg)` : ""}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        Commission{" "}
                        {f.commission_bps != null
                          ? `${f.commission_bps / 100}% (fare override)`
                          : agreementFor(f.operator_id, mode)
                            ? `${agreementFor(f.operator_id, mode)!.commission_bps / 100}% (agreement)`
                            : "not set: no active agreement, so this can't sell"}
                        {" · "}
                        Policy{" "}
                        {f.cancellation_policy_id
                          ? `${policies?.find((p) => p.id === f.cancellation_policy_id)?.name ?? "override"} (fare override)`
                          : "from the agreement or jurisdiction default"}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="font-mono font-bold">{formatMoney(Number(f.adult_fare_minor), f.currency)}</span>
                      <Chip tone={f.is_placeholder ? "warning" : "success"}>
                        {f.is_placeholder ? "Unconfirmed" : "On sale"}
                      </Chip>
                    </span>
                  </div>
                  {mode && managesMode(mode) ? (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs font-semibold text-blue-700 dark:text-highlight">
                        Review and confirm
                      </summary>
                      <div className="mt-2">
                        <ActionForm
                          action={saveFareRuleAsStaff}
                          hidden={{
                            routeId: f.route_id,
                            operatorId: f.operator_id,
                            seatClass: f.seat_class,
                            currency: f.currency,
                          }}
                          submitLabel="Save fare"
                          fields={[
                            {
                              name: "adultFareMinor",
                              label: `Adult fare (${f.currency})`,
                              type: "money",
                              required: true,
                              defaultValue: Number(f.adult_fare_minor) / 100,
                            },
                            {
                              name: "childFareBps",
                              label: "Child fare (% of adult)",
                              type: "percent",
                              required: true,
                              defaultValue: f.child_fare_bps / 100,
                            },
                            {
                              name: "infantFareMinor",
                              label: `Infant fare (${f.currency})`,
                              type: "money",
                              required: true,
                              defaultValue: Number(f.infant_fare_minor) / 100,
                            },
                            {
                              name: "freeLuggageKg",
                              label: "Free luggage (kg)",
                              type: "number",
                              required: true,
                              defaultValue: f.free_luggage_kg,
                            },
                            {
                              name: "excessLuggagePerKgMinor",
                              label: `Extra luggage per kg (${f.currency})`,
                              type: "money",
                              required: true,
                              defaultValue: Number(f.excess_luggage_per_kg_minor) / 100,
                            },
                            {
                              name: "maxLuggageKgPerPassenger",
                              label: "Most luggage per passenger (kg, optional)",
                              type: "number",
                              defaultValue: f.max_luggage_kg_per_passenger ?? "",
                              hint: "Heavier goods must be booked as cargo.",
                            },
                            {
                              name: "commissionBps",
                              label: "Commission override (%, optional)",
                              type: "percent",
                              defaultValue: f.commission_bps != null ? f.commission_bps / 100 : "",
                              hint: "Blank: the operator agreement's rate.",
                            },
                            {
                              name: "cancellationPolicyId",
                              label: "Policy override (optional)",
                              type: "select",
                              defaultValue: f.cancellation_policy_id ?? "",
                              options: (policies ?? [])
                                .filter((p) => !p.mode || p.mode === mode)
                                .map((p) => ({ value: p.id, label: p.name })),
                            },
                            {
                              name: "confirmed",
                              label: "Confirmed with the operator: put on sale",
                              type: "checkbox",
                              defaultValue: !f.is_placeholder,
                              wide: true,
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
          <Empty title="No fares yet" body="Operators propose fares for open routes from their portal." />
        )}
      </Panel>
    </BizPage>
  );
}
