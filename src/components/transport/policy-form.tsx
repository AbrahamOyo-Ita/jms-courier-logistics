"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";

import { describePolicy, type PolicyTier } from "@/lib/transport/fares";
import { saveCancellationPolicy } from "@/server/actions/transport-admin";
import { SelectField } from "@/components/ui/form-fields";
import { NumberInput } from "@/components/ui/number-input";

const input = "mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm";

/**
 * Create or edit a cancellation and refund policy (client decision §5). Tiers are the
 * fee kept when a customer cancels at least N hours before departure; below the lowest
 * tier there is no refund. The preview uses the same wording customers see.
 */
export function PolicyForm({
  policy,
  modes,
  canAllModes,
}: {
  policy?: {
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
  modes: string[];
  canAllModes: boolean;
}) {
  const router = useRouter();
  const [tiers, setTiers] = React.useState<PolicyTier[]>(policy?.tiers ?? []);
  const [pending, start] = React.useTransition();
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const setTier = (i: number, patch: Partial<PolicyTier>) =>
    setTiers((t) => t.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        start(async () => {
          const r = await saveCancellationPolicy({
            id: policy?.id,
            name: f.get("name"),
            mode: f.get("mode") ?? "",
            countryCode: String(f.get("countryCode") || "NG").toUpperCase(),
            tiers,
            refundApproval: f.get("refundApproval"),
            regulationNote: f.get("regulationNote") || undefined,
            isDefault: f.get("isDefault") === "on",
            isActive: f.get("isActive") === "on",
          });
          setMsg({ ok: r.ok, text: r.message });
          if (r.ok) router.refresh();
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium sm:col-span-2">
          Name
          <input name="name" required defaultValue={policy?.name} className={input} placeholder="e.g. Road standard" />
        </label>
        <label className="block text-sm font-medium">
          Mode
          <SelectField name="mode" defaultValue={policy?.mode ?? ""} className={input}>
            {canAllModes ? <option value="">All modes</option> : null}
            {modes.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </SelectField>
        </label>
        <label className="block text-sm font-medium">
          Country (ISO code)
          <input
            name="countryCode"
            defaultValue={policy?.country_code ?? "NG"}
            maxLength={2}
            className={`${input} font-mono uppercase`}
          />
        </label>
        <label className="block text-sm font-medium">
          Refunds
          <SelectField name="refundApproval" defaultValue={policy?.refund_approval ?? "manual"} className={input}>
            <option value="manual">Need finance approval</option>
            <option value="auto">Paid automatically (where permitted)</option>
          </SelectField>
        </label>
        <div className="flex flex-col justify-end gap-1.5 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="isDefault" defaultChecked={policy?.is_default} className="size-4" /> Default
            for this mode and country
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="isActive" defaultChecked={policy?.is_active ?? true} className="size-4" />{" "}
            Active
          </label>
        </div>
      </div>
      <fieldset className="rounded-xl border p-3">
        <legend className="px-1 text-sm font-semibold">Refund tiers</legend>
        {tiers.length ? (
          <ul className="space-y-2">
            {tiers.map((t, i) => (
              <li key={i} className="flex flex-wrap items-end gap-2 text-sm">
                <label className="block">
                  At least (hours before)
                  <NumberInput
                    min={0}
                    max={720}
                    value={t.min_hours}
                    onChange={(e) => setTier(i, { min_hours: Number(e.target.value) })}
                    className={`${input} w-32`}
                  />
                </label>
                <label className="block">
                  Fee kept (%)
                  <NumberInput
                    min={0}
                    max={100}
                    step="0.5"
                    value={t.fee_bps / 100}
                    onChange={(e) => setTier(i, { fee_bps: Math.round(Number(e.target.value) * 100) })}
                    className={`${input} w-28`}
                  />
                </label>
                <button
                  type="button"
                  aria-label="Remove tier"
                  onClick={() => setTiers((x) => x.filter((_, j) => j !== i))}
                  className="mb-1 grid size-9 place-items-center rounded-lg border text-red-700"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No tiers: tickets are not refundable.</p>
        )}
        <button
          type="button"
          onClick={() => setTiers((x) => [...x, { min_hours: 0, fee_bps: 0 }])}
          disabled={tiers.length >= 8}
          className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-highlight"
        >
          <Plus className="size-4" aria-hidden /> Add tier
        </button>
        <ul className="mt-3 list-disc pl-5 text-xs text-muted-foreground">
          {describePolicy(tiers).map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </fieldset>
      <label className="block text-sm font-medium">
        Regulation or agreement note (shown to customers)
        <textarea
          name="regulationNote"
          defaultValue={policy?.regulation_note ?? ""}
          rows={2}
          className="mt-1 w-full rounded-xl border bg-background p-3 text-sm"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button
          disabled={pending}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-navy-900 px-5 text-sm font-bold text-white disabled:opacity-60"
        >
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null} Save policy
        </button>
        {msg ? (
          <p role="status" className={`text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>
            {msg.text}
          </p>
        ) : null}
      </div>
    </form>
  );
}
