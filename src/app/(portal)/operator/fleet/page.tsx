import type { Metadata } from "next";
import { Truck } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { ActionForm } from "@/components/transport/action-form";
import { ApprovalChip, Empty } from "@/components/transport/chips";
import { DocChecklist, type DocRow } from "@/components/transport/doc-checklist";
import { DocumentUpload } from "@/components/transport/document-upload";
import { NoOperator } from "@/components/transport/no-operator";
import { MODE_META, VEHICLE_KINDS, isMode } from "@/lib/transport/modes";
import { addVehicle } from "@/server/actions/transport-ops";
import { adminDb } from "@/server/db";
import { currentOperator, requiredDocumentsFor } from "@/server/transport/context";

export const metadata: Metadata = { title: "Fleet" };

export default async function Page() {
  const op = await currentOperator();
  if (!op) return <NoOperator />;
  const db = adminDb();
  const [{ data: vehicles }, { data: layouts }, { data: required }] = await Promise.all([
    db
      .from("vehicles")
      .select("id,mode,kind,make_model,registration,name,status,review_note,amenities,has_gps,seat_layouts(name)")
      .eq("operator_id", op.orgId)
      .order("created_at"),
    db.from("seat_layouts").select("id,name,mode").in("mode", op.modes).order("name"),
    requiredDocumentsFor("vehicle", op.modes, op.countryCode).then((data) => ({ data })),
  ]);
  const ids = (vehicles ?? []).map((v) => v.id);
  const { data: docs } = ids.length
    ? await db
        .from("transport_documents")
        .select("id,subject_id,kind,status,expires_on,review_note,created_at")
        .eq("subject_type", "vehicle")
        .in("subject_id", ids)
    : { data: [] };
  const kinds = op.modes.flatMap((m) => VEHICLE_KINDS[isMode(m) ? m : "road"]);
  return (
    <BizPage
      icon={Truck}
      eyebrow={op.name}
      title="Fleet"
      description="Every vehicle needs JMS approval and current papers before it can carry passengers. Expired papers take it off sale automatically."
    >
      {op.isAdmin ? (
        <Panel title="Add a vehicle">
          <ActionForm
            action={addVehicle}
            submitLabel="Add vehicle"
            resetOnSuccess
            fields={[
              {
                name: "mode",
                label: "Mode",
                type: "select",
                required: true,
                options: op.modes.map((m) => ({ value: m, label: MODE_META[isMode(m) ? m : "road"].label })),
              },
              {
                name: "kind",
                label: "Type",
                type: "select",
                required: true,
                options: kinds.map((k) => ({ value: k, label: k })),
              },
              { name: "makeModel", label: "Make and model", required: true, placeholder: "e.g. Toyota Hiace 2019" },
              { name: "registration", label: "Registration / plate", required: true },
              { name: "name", label: "Name (optional)", placeholder: "Vessel or fleet name" },
              {
                name: "seatLayoutId",
                label: "Seat layout",
                type: "select",
                required: true,
                options: (layouts ?? []).map((l) => ({ value: l.id, label: `${l.name} (${l.mode})` })),
              },
              {
                name: "amenities",
                label: "Amenities",
                type: "checks",
                options: [
                  "Air conditioning",
                  "Wi-Fi",
                  "Phone charging",
                  "Reclining seats",
                  "Toilet",
                  "Life jackets",
                ].map((a) => ({ value: a, label: a })),
              },
              { name: "hasGps", label: "Has a GPS tracker (live tracking for passengers)", type: "checkbox" },
              {
                name: "cargoCapacityKg",
                label: "Cargo capacity (kg, optional)",
                type: "number",
                hint: "For vessels and vehicles that also carry cargo. Cargo is booked as a separate shipment.",
              },
            ]}
          />
        </Panel>
      ) : null}
      {vehicles?.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {vehicles.map((v) => {
            const required_ = (required ?? []).filter((r) => r.mode === v.mode);
            return (
              <Panel
                key={v.id}
                title={`${v.registration} · ${v.make_model}`}
                description={`${MODE_META[isMode(v.mode) ? v.mode : "road"].label} ${v.kind} · ${(v.seat_layouts as unknown as { name: string }).name}`}
                action={<ApprovalChip status={v.status} />}
              >
                {v.review_note ? (
                  <p className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{v.review_note}</p>
                ) : null}
                <DocChecklist
                  required={required_}
                  docs={((docs ?? []) as (DocRow & { subject_id: string })[]).filter((d) => d.subject_id === v.id)}
                />
                {op.isAdmin ? (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-sm font-semibold text-blue-700 dark:text-highlight">Upload a document</summary>
                    <div className="mt-3">
                      <DocumentUpload
                        subjectType="vehicle"
                        subjectId={v.id}
                        kinds={required_.map((r) => ({ kind: r.kind, label: r.label, expires: r.expires }))}
                      />
                    </div>
                  </details>
                ) : null}
              </Panel>
            );
          })}
        </div>
      ) : (
        <Panel>
          <Empty
            title="No vehicles yet"
            body="Add your first vehicle, then upload its registration, inspection and insurance papers."
          />
        </Panel>
      )}
    </BizPage>
  );
}
