import type { Metadata } from "next";
import { ListChecks } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { ActionForm } from "@/components/transport/action-form";
import { Chip } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { PreviewNote } from "@/components/transport/preview-note";
import { MODES, SERVICE_STATUS_LABEL } from "@/lib/transport/modes";
import { PARTNER_TYPE_LABEL, PARTNER_TYPES } from "@/lib/transport/schemas";
import {
  saveComplianceItem,
  saveRequiredDocument,
  saveServiceSettings,
  setServiceStatus,
  signOffComplianceItem,
} from "@/server/actions/transport-admin";
import { adminDb } from "@/server/db";
import { TRANSPORT_PAGE_ROLES, transportStaffPage } from "@/server/transport/admin-page";

export const metadata: Metadata = { title: "Services and compliance" };

/**
 * The activation gate (A9 rule 2). Seeded items are placeholders until JMS confirms the
 * real regulatory requirement (docs/placeholders.md row 52); a placeholder can't be
 * signed off, and Postgres refuses to activate a service with any open required item.
 */
export default async function Page() {
  const { live, managesMode } = await transportStaffPage(TRANSPORT_PAGE_ROLES);
  const header = {
    icon: ListChecks,
    eyebrow: "JMS Logistics & Transport",
    title: "Services and compliance",
    description:
      "One service per mode and country. Confirm each requirement for that jurisdiction, record the evidence you checked, then switch the service on. Editing a signed-off item clears its sign-off.",
  };
  if (!live)
    return (
      <BizPage {...header}>
        <PreviewNote />
      </BizPage>
    );
  const db = adminDb();
  const [{ data: services }, { data: items }, { data: docs }] = await Promise.all([
    db.from("transport_services").select("*").order("mode"),
    db.from("transport_compliance_items").select("*").order("position"),
    db.from("transport_required_documents").select("*").order("subject_type").order("label"),
  ]);
  const partnerOptions = PARTNER_TYPES.map((p) => ({ value: p, label: PARTNER_TYPE_LABEL[p] }));
  const myModes = MODES.filter(managesMode);
  return (
    <BizPage {...header}>
      {(services ?? []).map((s) => {
        const list = (items ?? []).filter((i) => i.service_id === s.id);
        const open = list.filter((i) => i.required && (i.is_placeholder || !i.signed_off_at)).length;
        const can = managesMode(s.mode);
        return (
          <Panel
            key={s.id}
            title={s.name}
            description={
              open ? `${open} required item${open === 1 ? "" : "s"} still open` : "Every required item is signed off"
            }
            action={
              <Chip tone={s.status === "active" ? "success" : s.status === "suspended" ? "danger" : "warning"}>
                {SERVICE_STATUS_LABEL[s.status] ?? s.status}
              </Chip>
            }
          >
            {s.status_note ? <p className="mb-3 text-sm text-muted-foreground">Note: {s.status_note}</p> : null}
            <ul className="divide-y">
              {list.map((i) => (
                <li key={i.id} className="py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <span className="text-sm">
                      <span className="font-semibold">{i.label}</span>
                      {i.description ? <span className="block text-muted-foreground">{i.description}</span> : null}
                      {i.signed_off_at ? (
                        <span className="block text-xs text-green-800">
                          Signed off {tripDateTime(i.signed_off_at)}: {i.evidence_note}
                        </span>
                      ) : null}
                    </span>
                    <span className="flex gap-1.5">
                      {i.required ? <Chip tone="neutral">Required</Chip> : null}
                      <Chip tone={i.is_placeholder ? "warning" : i.signed_off_at ? "success" : "info"}>
                        {i.is_placeholder ? "[PLACEHOLDER] unconfirmed" : i.signed_off_at ? "Signed off" : "Confirmed"}
                      </Chip>
                    </span>
                  </div>
                  {can ? (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm font-semibold text-blue-700 dark:text-highlight">
                        {i.is_placeholder ? "Confirm requirement" : i.signed_off_at ? "Edit" : "Sign off or edit"}
                      </summary>
                      <div className="mt-3 grid gap-4 lg:grid-cols-2">
                        <ActionForm
                          action={saveComplianceItem}
                          hidden={{ id: i.id, serviceId: s.id }}
                          submitLabel="Save requirement"
                          tone="secondary"
                          fields={[
                            { name: "label", label: "Requirement", required: true, defaultValue: i.label, wide: true },
                            {
                              name: "description",
                              label: "Details",
                              type: "textarea",
                              defaultValue: i.description ?? "",
                              wide: true,
                            },
                            {
                              name: "required",
                              label: "Required before go-live",
                              type: "checkbox",
                              defaultValue: i.required,
                            },
                            {
                              name: "confirmed",
                              label: "JMS has confirmed this requirement",
                              type: "checkbox",
                              defaultValue: !i.is_placeholder,
                            },
                          ]}
                        />
                        {!i.is_placeholder && !i.signed_off_at ? (
                          <ActionForm
                            action={signOffComplianceItem}
                            hidden={{ id: i.id }}
                            submitLabel="Sign off"
                            fields={[
                              {
                                name: "evidence",
                                label: "Evidence checked (certificate number, document, date)",
                                type: "textarea",
                                required: true,
                                wide: true,
                              },
                            ]}
                          />
                        ) : null}
                      </div>
                    </details>
                  ) : null}
                </li>
              ))}
            </ul>
            {can ? (
              <div className="mt-4 grid gap-4 border-t pt-4 lg:grid-cols-2">
                <ActionForm
                  action={saveComplianceItem}
                  hidden={{ serviceId: s.id, confirmed: false }}
                  submitLabel="Add requirement"
                  tone="secondary"
                  resetOnSuccess
                  fields={[
                    { name: "label", label: "New requirement", required: true, wide: true },
                    { name: "required", label: "Required before go-live", type: "checkbox", defaultValue: true },
                  ]}
                />
                <ActionForm
                  action={setServiceStatus}
                  hidden={{ serviceId: s.id }}
                  submitLabel="Change status"
                  confirm="Change this service's status? Going live opens it for booking."
                  fields={[
                    {
                      name: "status",
                      label: "Status",
                      type: "select",
                      required: true,
                      defaultValue: s.status,
                      options: Object.entries(SERVICE_STATUS_LABEL).map(([value, label]) => ({ value, label })),
                    },
                    { name: "note", label: "Note (shown in the audit log)" },
                  ]}
                />
              </div>
            ) : null}
            <section className="mt-5 border-t pt-4">
              <h3 className="text-sm font-semibold">Documents partners must upload ({s.country_code})</h3>
              <p className="text-xs text-muted-foreground">
                Staff verify each one; an expired or missing document stops the operator, vehicle, driver or route from
                being scheduled or sold.
              </p>
              <ul className="mt-2 divide-y text-sm">
                {(docs ?? [])
                  .filter((d) => d.mode === s.mode && d.country_code === s.country_code)
                  .map((d) => (
                    <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span>
                        <span className="font-medium">{d.label}</span>{" "}
                        <span className="text-muted-foreground">
                          · {d.subject_type} · {d.expires ? "expires" : "no expiry"}
                          {d.applies_to?.length
                            ? ` · ${(d.applies_to as (typeof PARTNER_TYPES)[number][]).map((t) => PARTNER_TYPE_LABEL[t]).join(", ")} only`
                            : ""}
                        </span>
                      </span>
                      {can ? (
                        <ActionForm
                          action={saveRequiredDocument}
                          hidden={{
                            id: d.id,
                            subjectType: d.subject_type,
                            mode: d.mode,
                            countryCode: d.country_code,
                            kind: d.kind,
                            label: d.label,
                            expires: d.expires,
                            appliesTo: d.applies_to ?? [],
                            isActive: !d.is_active,
                          }}
                          submitLabel={d.is_active ? "Retire" : "Require again"}
                          tone="secondary"
                          confirm={d.is_active ? "Stop requiring this document?" : undefined}
                        />
                      ) : (
                        <Chip tone={d.is_active ? "success" : "neutral"}>{d.is_active ? "Required" : "Retired"}</Chip>
                      )}
                    </li>
                  ))}
              </ul>
              {can ? (
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm font-semibold text-blue-700 dark:text-highlight">
                    Require another document
                  </summary>
                  <div className="mt-3">
                    <ActionForm
                      action={saveRequiredDocument}
                      hidden={{ mode: s.mode, countryCode: s.country_code }}
                      submitLabel="Add document"
                      tone="secondary"
                      resetOnSuccess
                      fields={[
                        {
                          name: "subjectType",
                          label: "Who uploads it",
                          type: "select",
                          required: true,
                          options: [
                            { value: "operator", label: "Operator or partner" },
                            { value: "vehicle", label: s.mode === "sea" ? "Vessel" : "Vehicle" },
                            { value: "driver", label: s.mode === "sea" ? "Captain or crew" : "Driver" },
                            { value: "route", label: "Route (permit or licence)" },
                          ],
                        },
                        { name: "label", label: "Document name", required: true, placeholder: "e.g. Route permit" },
                        { name: "kind", label: "Short code", required: true, placeholder: "route_permit" },
                        { name: "expires", label: "Has an expiry date", type: "checkbox", defaultValue: true },
                        {
                          name: "appliesTo",
                          label: "Only for these partner types (none ticked: all)",
                          type: "checks",
                          options: partnerOptions,
                          wide: true,
                        },
                      ]}
                    />
                  </div>
                </details>
              ) : null}
            </section>
            {can ? (
              <details className="mt-4 border-t pt-4">
                <summary className="cursor-pointer text-sm font-semibold text-blue-700 dark:text-highlight">Service settings</summary>
                <div className="mt-3">
                  <ActionForm
                    action={saveServiceSettings}
                    hidden={{ serviceId: s.id, mode: s.mode, countryCode: s.country_code }}
                    submitLabel="Save settings"
                    tone="secondary"
                    fields={[
                      { name: "name", label: "Name", required: true, defaultValue: s.name, wide: true },
                      {
                        name: "seatSelection",
                        label: "Customers pick seats",
                        type: "checkbox",
                        defaultValue: s.seat_selection,
                      },
                      {
                        name: "crewManaged",
                        label: "JMS assigns the driver or captain",
                        type: "checkbox",
                        defaultValue: s.crew_managed,
                      },
                      {
                        name: "requiresPassengerId",
                        label: "Passenger ID needed at booking",
                        type: "checkbox",
                        defaultValue: s.requires_passenger_id,
                      },
                      {
                        name: "allowedPartnerTypes",
                        label: "Who can run trips",
                        type: "checks",
                        options: partnerOptions,
                        defaultValue: s.allowed_partner_types,
                        wide: true,
                      },
                    ]}
                  />
                </div>
              </details>
            ) : null}
          </Panel>
        );
      })}
      {myModes.length ? (
        <Panel
          title="Open a new jurisdiction"
          description="Adds a draft service for a mode in another country. Its checklist starts as unconfirmed copies of the same mode's items; nothing sells until the local requirements are confirmed and signed off."
        >
          <ActionForm
            action={saveServiceSettings}
            submitLabel="Create draft service"
            resetOnSuccess
            fields={[
              {
                name: "mode",
                label: "Mode",
                type: "select",
                required: true,
                options: myModes.map((m) => ({ value: m, label: m })),
              },
              { name: "countryCode", label: "Country (ISO code)", required: true, placeholder: "GH" },
              { name: "name", label: "Name", required: true, placeholder: "e.g. Intercity road, Ghana", wide: true },
              { name: "seatSelection", label: "Customers pick seats", type: "checkbox", defaultValue: true },
              { name: "crewManaged", label: "JMS assigns the driver or captain", type: "checkbox", defaultValue: true },
              { name: "requiresPassengerId", label: "Passenger ID needed at booking", type: "checkbox" },
              {
                name: "allowedPartnerTypes",
                label: "Who can run trips",
                type: "checks",
                options: partnerOptions,
                defaultValue: ["operator", "jms_fleet"],
                wide: true,
              },
            ]}
          />
        </Panel>
      ) : null}
    </BizPage>
  );
}
