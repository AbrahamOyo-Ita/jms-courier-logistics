"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CloudOff } from "lucide-react";

import { KYB_DOCUMENTS, businessDetailsSchema, missingKyb, type BusinessDetails } from "@/lib/applications/business";
import type { KycDocument, KycKind } from "@/lib/applications/kyc";
import type { MissingItem } from "@/lib/applications/missing";
import type { BusinessVerificationView } from "@/lib/applications/views";
import { BUSINESS_TYPES, BUSINESS_TYPE_LABELS } from "@/lib/auth/schemas";
import { saveBusinessDetails, submitBusinessVerification } from "@/server/actions/applications";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SelectBox } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { applyServerResult } from "./form-utils";
import { KycUploader } from "./kyc-uploader";
import { FormAlert } from "./wizard-frame";

const TYPE_OPTIONS = BUSINESS_TYPES.map((t) => ({ value: t, label: BUSINESS_TYPE_LABELS[t] }));
type Docs = Partial<Record<KycKind, KycDocument | null>>;

/**
 * Business verification (KYB): company details and three documents, then submit for
 * review. Editable while the business is a draft or the reviewer asked for changes.
 */
export function BusinessVerification({ view, live }: { view: BusinessVerificationView; live: boolean }) {
  const router = useRouter();
  const editable = view.canSubmit && (view.status === "draft" || view.status === "rejected");
  const [docs, setDocs] = React.useState<Docs>(() => {
    const out: Docs = {};
    for (const d of view.documents) out[d.kind] ??= d;
    return out;
  });
  const [localDocs, setLocalDocs] = React.useState<Set<KycKind>>(new Set());
  const [saved, setSaved] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitMsg, setSubmitMsg] = React.useState<{ tone: "error" | "info"; text: string } | null>(null);
  const [serverMissing, setServerMissing] = React.useState<MissingItem[]>([]);
  const [submitting, setSubmitting] = React.useState(false);

  const form = useForm<BusinessDetails>({
    resolver: zodResolver(businessDetailsSchema),
    defaultValues: {
      organizationId: view.organizationId,
      name: view.name,
      businessType: (view.businessType ?? undefined) as BusinessDetails["businessType"],
      registrationNumber: view.registrationNumber ?? "",
      address: view.address ?? "",
    },
  });
  const { errors, isSubmitting, isDirty } = form.formState;

  const present = KYB_DOCUMENTS.filter((k) => Boolean(docs[k]) || localDocs.has(k));
  const missing = missingKyb(present);
  const detailsOk = businessDetailsSchema.safeParse(form.getValues()).success;

  const submit = async () => {
    setSubmitting(true);
    setSubmitMsg(null);
    setServerMissing([]);
    try {
      if (!live) {
        setSubmitMsg({ tone: "info", text: "Verification opens when JMS accounts go live. Nothing was sent." });
        return;
      }
      if (isDirty) {
        setSubmitMsg({ tone: "error", text: "Save your business details first." });
        return;
      }
      const res = await submitBusinessVerification({ organizationId: view.organizationId });
      if (res.status === "ok") {
        setSubmitMsg({ tone: "info", text: res.message ?? "Submitted for review." });
        router.refresh();
        return;
      }
      if (res.status === "incomplete") setServerMissing(res.missing);
      else
        setSubmitMsg({
          tone: res.status === "unavailable" ? "info" : "error",
          text: res.message ?? "Please check the details.",
        });
    } catch {
      setSubmitMsg({ tone: "error", text: "We couldn't reach JMS. Check your connection and try again." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {!live ? (
        <div className="flex items-start gap-3 rounded-[20px] border bg-card p-4 text-sm">
          <CloudOff className="mt-0.5 size-5 shrink-0 text-blue-700 dark:text-highlight" aria-hidden />
          <p className="text-slate-700 dark:text-muted-foreground">
            <span className="font-semibold text-foreground">Preview mode.</span> Verification opens when JMS accounts go
            live. Nothing on this page is sent to JMS.
          </p>
        </div>
      ) : null}
      {!view.canSubmit ? (
        <p role="note" className="rounded-[20px] border bg-accent/50 p-4 text-sm">
          Only the business owner can update details and documents. Ask them to finish verification.
        </p>
      ) : null}

      <section aria-labelledby="kyb-details" className="rounded-[24px] border bg-card p-5 sm:p-6">
        <h2 id="kyb-details" className="font-display text-lg font-bold tracking-tight">
          Business details
        </h2>
        <form
          noValidate
          className="mt-5"
          onSubmit={form.handleSubmit(async (v) => {
            setFormError(null);
            setSaved(null);
            if (!live) {
              setSaved("Preview: details checked, nothing was sent.");
              form.reset(v);
              return;
            }
            const res = await saveBusinessDetails(v);
            if (res.status === "ok") {
              setSaved("Saved.");
              form.reset(v);
            } else setFormError(applyServerResult(form, res));
          })}
        >
          <fieldset disabled={!editable} className="grid gap-5 sm:grid-cols-2">
            <Field label="Registered business name" required error={errors.name?.message} className="sm:col-span-2">
              {(f) => <Input {...f} autoComplete="organization" {...form.register("name")} />}
            </Field>
            <Field label="Business type" required error={errors.businessType?.message}>
              {({ invalid: _invalid, ...f }) => (
                <Controller
                  control={form.control}
                  name="businessType"
                  render={({ field }) => (
                    <SelectBox
                      {...f}
                      value={field.value}
                      onValueChange={field.onChange}
                      onBlur={field.onBlur}
                      options={TYPE_OPTIONS}
                      placeholder="Choose a type"
                      disabled={!editable}
                    />
                  )}
                />
              )}
            </Field>
            <Field
              label="Registration number"
              required
              error={errors.registrationNumber?.message}
              hint="CAC RC or BN number, or your country's equivalent."
            >
              {(f) => <Input {...f} className="font-mono uppercase" {...form.register("registrationNumber")} />}
            </Field>
            <Field label="Business address" required error={errors.address?.message} className="sm:col-span-2">
              {(f) => <Textarea {...f} rows={2} autoComplete="street-address" {...form.register("address")} />}
            </Field>
          </fieldset>
          <FormAlert message={formError} />
          {editable ? (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button type="submit" variant="outline" disabled={isSubmitting || !isDirty}>
                {isSubmitting ? "Saving…" : "Save details"}
              </Button>
              <p role="status" className="text-sm text-muted-foreground">
                {saved ?? ""}
              </p>
            </div>
          ) : null}
        </form>
      </section>

      <section aria-labelledby="kyb-docs" className="rounded-[24px] border bg-card p-5 sm:p-6">
        <h2 id="kyb-docs" className="font-display text-lg font-bold tracking-tight">
          Documents
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Clear photos or PDFs. Files go to a private store that only you and the JMS review team can open.
        </p>
        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          {KYB_DOCUMENTS.map((k) => (
            <div key={k} id={k} className="scroll-mt-24">
              <KycUploader
                kind={k}
                organizationId={view.organizationId}
                live={live}
                locked={!editable}
                document={docs[k] ?? null}
                onChange={(d) => setDocs((p) => ({ ...p, [k]: d }))}
                localAdded={localDocs.has(k)}
                onLocalChange={(added) =>
                  setLocalDocs((p) => {
                    const n = new Set(p);
                    if (added) n.add(k);
                    else n.delete(k);
                    return n;
                  })
                }
              />
            </div>
          ))}
        </div>
      </section>

      {editable ? (
        <section aria-labelledby="kyb-submit" className="rounded-[24px] border bg-card p-5 sm:p-6">
          <h2 id="kyb-submit" className="font-display text-lg font-bold tracking-tight">
            Submit for review
          </h2>
          {serverMissing.length || missing.length || !detailsOk ? (
            <ul className="mt-3 flex list-disc flex-col gap-1 pl-5 text-sm" aria-label="Still needed">
              {!detailsOk ? <li>Complete the business details</li> : null}
              {(serverMissing.length
                ? serverMissing.map((m) => m.label)
                : missing.map((k) => `Upload: ${k.replace(/_/g, " ")}`)
              ).map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Everything is in. Once you submit, details are locked while the JMS team reviews them.
            </p>
          )}
          {submitMsg ? (
            <p
              role={submitMsg.tone === "error" ? "alert" : "status"}
              className={
                submitMsg.tone === "error"
                  ? "mt-4 rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-[#a51b1b] dark:text-[#f8a3a3]"
                  : "mt-4 rounded-2xl border bg-accent/50 px-4 py-3 text-sm"
              }
            >
              {submitMsg.text}
            </p>
          ) : null}
          <Button
            type="button"
            arrow
            className="mt-5"
            disabled={submitting || (live && (missing.length > 0 || !detailsOk))}
            onClick={() => void submit()}
          >
            {submitting ? "Submitting…" : "Submit for verification"}
          </Button>
        </section>
      ) : null}
    </div>
  );
}
