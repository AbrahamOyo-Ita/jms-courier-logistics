"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Download, MapPin, Pencil, Plus, Star, Trash2, Upload } from "lucide-react";
import { addressSchema } from "@/lib/merchant/address-schema";
import { parseCsvText } from "@/lib/bulk/template";
import { parsePhone } from "@/lib/phone";
import { deleteAddress, importAddresses, saveAddress } from "@/server/actions/address-book";
import { confirmDialog } from "@/components/ui/confirm-dialog";

export type SavedAddress = {
  id: string;
  label: string;
  contact_name: string;
  phone: string;
  email: string | null;
  line1: string;
  line2: string | null;
  city: string;
  region: string | null;
  country_code: string;
  postal_code: string | null;
  is_default: boolean;
};

const IMPORT_COLUMNS = ["label", "contact_name", "phone", "email", "line1", "line2", "city", "region", "country_code", "postal_code"] as const;
const field = "mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm";

function toInput(r: Record<string, string>) {
  const country = (r.country_code || "NG").trim().toUpperCase();
  const phone = parsePhone(r.phone ?? "", (/^[A-Z]{2}$/.test(country) ? country : "NG") as "NG");
  return {
    label: (r.label || "Address").trim(),
    contactName: (r.contact_name ?? "").trim(),
    phone: phone.valid ? phone.e164 : (r.phone ?? "").trim(),
    email: (r.email ?? "").trim(),
    line1: (r.line1 ?? "").trim(),
    line2: (r.line2 ?? "").trim(),
    city: (r.city ?? "").trim(),
    region: (r.region ?? "").trim(),
    countryCode: country,
    postalCode: (r.postal_code ?? "").trim(),
  };
}

export function AddressBook({
  scope,
  addresses,
  canEdit = true,
}: {
  scope: "personal" | "business";
  addresses: SavedAddress[];
  canEdit?: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<SavedAddress | "new" | null>(null);
  const [pending, start] = React.useTransition();
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [imported, setImported] = React.useState<{ rows: ReturnType<typeof toInput>[]; errors: (string | null)[] } | null>(null);

  function submit(form: FormData) {
    const values = {
      label: String(form.get("label") ?? ""),
      contactName: String(form.get("contactName") ?? ""),
      phone: String(form.get("phone") ?? ""),
      email: String(form.get("email") ?? ""),
      line1: String(form.get("line1") ?? ""),
      line2: String(form.get("line2") ?? ""),
      city: String(form.get("city") ?? ""),
      region: String(form.get("region") ?? ""),
      countryCode: String(form.get("countryCode") ?? "").toUpperCase(),
      postalCode: String(form.get("postalCode") ?? ""),
    };
    const isDefault = form.get("isDefault") === "on";
    const normalised = toInput({ ...values, contact_name: values.contactName, country_code: values.countryCode, postal_code: values.postalCode });
    start(async () => {
      const r = await saveAddress(scope, { ...normalised, isDefault }, editing && editing !== "new" ? editing.id : undefined);
      setMessage({ ok: r.ok, text: r.message });
      if (r.ok) {
        setEditing(null);
        router.refresh();
      }
    });
  }

  async function remove(id: string) {
    if (!(await confirmDialog({ title: "Delete this address?", confirmLabel: "Delete", danger: true }))) return;
    start(async () => {
      const r = await deleteAddress(scope, id);
      setMessage({ ok: r.ok, text: r.message });
      if (r.ok) router.refresh();
    });
  }

  async function onImport(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    let table: string[][];
    try {
      if (/\.xlsx$/i.test(file.name)) {
        const { default: readXlsxFile } = await import("read-excel-file");
        table = (await readXlsxFile(file)).map((r) => r.map((c) => (c == null ? "" : String(c))));
      } else table = parseCsvText(await file.text());
    } catch {
      return setMessage({ ok: false, text: "The file could not be read. Use the CSV template." });
    }
    const [head, ...body] = table.filter((r) => r.some((c) => c.trim()));
    if (!head || !body.length) return setMessage({ ok: false, text: "The file needs a header row and at least one address." });
    const keys = head.map((h) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_"));
    const rows = body.slice(0, 1000).map((cells) => toInput(Object.fromEntries(keys.map((k, i) => [k, cells[i] ?? ""]))));
    setImported({ rows, errors: rows.map((r) => {
      const p = addressSchema.safeParse(r);
      return p.success ? null : `${p.error.issues[0]?.path.join(".")}: ${p.error.issues[0]?.message}`;
    }) });
  }

  function confirmImport() {
    if (!imported) return;
    const good = imported.rows.filter((_, i) => !imported.errors[i]);
    start(async () => {
      const r = await importAddresses(scope, good);
      if (r.ok) {
        setMessage({ ok: true, text: `${r.imported} addresses imported.` });
        setImported(null);
        router.refresh();
      } else setMessage({ ok: false, text: r.message });
    });
  }

  const current = editing && editing !== "new" ? editing : null;

  return (
    <div className="space-y-5">
      {canEdit ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white"
          >
            <Plus className="size-4" aria-hidden /> Add address
          </button>
          <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border bg-card px-5 text-sm font-semibold focus-within:ring-2 focus-within:ring-blue-500">
            <Upload className="size-4" aria-hidden /> Import CSV or Excel
            <input type="file" accept=".csv,.xlsx" className="sr-only" onChange={(e) => void onImport(e.target.files?.[0])} />
          </label>
          <button
            type="button"
            onClick={() => {
              const csv = `${IMPORT_COLUMNS.join(",")}\r\nWarehouse,Sample Contact,+2348012345678,,1 Sample Street,,Lagos,Lagos,NG,\r\n`;
              const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
              const a = document.createElement("a");
              a.href = url;
              a.download = "jms-address-template.csv";
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
            className="inline-flex h-11 items-center gap-2 rounded-xl border bg-card px-5 text-sm font-semibold"
          >
            <Download className="size-4" aria-hidden /> Import template
          </button>
        </div>
      ) : null}

      {imported ? (
        <div className="rounded-[24px] border bg-card p-5">
          <h3 className="font-display text-lg font-bold">Review import</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {imported.rows.length - imported.errors.filter(Boolean).length} ready · {imported.errors.filter(Boolean).length} with problems
            (skipped; fix them in the file and import again).
          </p>
          <ul className="mt-3 max-h-64 divide-y overflow-auto rounded-xl border text-sm">
            {imported.rows.map((r, i) => (
              <li key={i} className={`flex flex-wrap gap-2 px-3 py-2 ${imported.errors[i] ? "bg-red-50" : ""}`}>
                <span className="font-semibold">{r.label}</span>
                <span className="text-muted-foreground">
                  {r.contactName} · {r.line1}, {r.city} {r.countryCode}
                </span>
                {imported.errors[i] ? <span className="w-full text-xs text-red-700">{imported.errors[i]}</span> : null}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => setImported(null)} className="h-10 rounded-xl border px-4 text-sm font-semibold">
              Cancel
            </button>
            <button
              type="button"
              disabled={pending || imported.errors.every(Boolean)}
              onClick={confirmImport}
              className="h-10 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-50"
            >
              Import {imported.rows.length - imported.errors.filter(Boolean).length} addresses
            </button>
          </div>
        </div>
      ) : null}

      {editing ? (
        <form
          action={submit}
          key={current?.id ?? "new"}
          className="grid gap-3 rounded-[24px] border bg-card p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3"
        >
          <h3 className="font-display text-lg font-bold sm:col-span-2 lg:col-span-3">{current ? "Edit address" : "New address"}</h3>
          <label className="text-sm font-medium">
            Label
            <input name="label" required maxLength={40} defaultValue={current?.label ?? ""} placeholder="Warehouse, Home…" className={field} />
          </label>
          <label className="text-sm font-medium">
            Contact name
            <input name="contactName" required maxLength={120} defaultValue={current?.contact_name ?? ""} className={field} />
          </label>
          <label className="text-sm font-medium">
            Phone
            <input name="phone" required inputMode="tel" defaultValue={current?.phone ?? ""} placeholder="+2348012345678" className={field} />
          </label>
          <label className="text-sm font-medium">
            Email (optional)
            <input name="email" type="email" defaultValue={current?.email ?? ""} className={field} />
          </label>
          <label className="text-sm font-medium lg:col-span-2">
            Street address
            <input name="line1" required minLength={3} maxLength={200} defaultValue={current?.line1 ?? ""} className={field} />
          </label>
          <label className="text-sm font-medium">
            Address line 2 (optional)
            <input name="line2" maxLength={200} defaultValue={current?.line2 ?? ""} className={field} />
          </label>
          <label className="text-sm font-medium">
            City
            <input name="city" required maxLength={120} defaultValue={current?.city ?? ""} className={field} />
          </label>
          <label className="text-sm font-medium">
            State or region
            <input name="region" maxLength={120} defaultValue={current?.region ?? ""} className={field} />
          </label>
          <label className="text-sm font-medium">
            Country code
            <input name="countryCode" required pattern="[A-Za-z]{2}" maxLength={2} defaultValue={current?.country_code ?? "NG"} className={`${field} uppercase`} />
          </label>
          <label className="text-sm font-medium">
            Postal code (optional)
            <input name="postalCode" maxLength={20} defaultValue={current?.postal_code ?? ""} className={field} />
          </label>
          {scope === "personal" ? (
            <label className="flex items-center gap-2 self-end text-sm font-medium">
              <input type="checkbox" name="isDefault" defaultChecked={current?.is_default ?? false} className="size-4" /> Default address
            </label>
          ) : null}
          <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
            <button type="button" onClick={() => setEditing(null)} className="h-11 rounded-xl border px-5 text-sm font-semibold">
              Cancel
            </button>
            <button disabled={pending} className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50">
              {pending ? "Saving…" : "Save address"}
            </button>
          </div>
        </form>
      ) : null}

      {message && (
        <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-green-700" : "text-red-700"}`}>
          {message.text}
        </p>
      )}

      {addresses.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {addresses.map((a) => (
            <li key={a.id} className="flex flex-col gap-3 rounded-[22px] border bg-card p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
                  <MapPin className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-semibold">
                    {a.label}
                    {a.is_default ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-800">
                        <Star className="size-3" aria-hidden /> Default
                      </span>
                    ) : null}
                  </p>
                  <p className="text-sm">{a.contact_name}</p>
                  <p className="text-sm text-muted-foreground">
                    {[a.line1, a.line2, a.city, a.region, a.country_code].filter(Boolean).join(", ")}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">{a.phone}</p>
                </div>
              </div>
              {canEdit ? (
                <div className="mt-auto flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(a)}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-semibold"
                  >
                    <Pencil className="size-3.5" aria-hidden /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(a.id)}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-semibold text-red-700"
                  >
                    <Trash2 className="size-3.5" aria-hidden /> Delete
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-[24px] border bg-card p-8 text-center">
          <p className="font-display font-bold">No saved addresses yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {scope === "business"
              ? "Save your warehouses and frequent recipients, or import them from a spreadsheet. Bulk uploads can use a saved pickup address."
              : "Save the places you send from and to, so booking takes seconds."}
          </p>
        </div>
      )}
    </div>
  );
}
