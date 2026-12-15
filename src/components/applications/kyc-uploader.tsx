"use client";

import * as React from "react";
import { Camera, CheckCircle2, FileText, Info, Lock, RefreshCcw, Trash2, Upload } from "lucide-react";

import {
  KYC_BUCKET,
  KYC_KIND_META,
  KYC_MAX_BYTES,
  acceptedTypes,
  type KycContentType,
  type KycDocument,
  type KycKind,
} from "@/lib/applications/kyc";
import type { ApplicationResult } from "@/lib/applications/result";
import { formatBytes } from "@/lib/media/compress-image";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { confirmKycUpload, createKycUpload, removeKycDocument } from "@/server/actions/kyc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CameraCapture } from "@/components/ui/camera-capture";
import { FileDrop, type DroppedFile } from "@/components/ui/file-drop";

type Phase =
  { kind: "idle" } | { kind: "uploading"; progress: number; label: string } | { kind: "error"; message: string };

type Preview = { name: string; size: number; type: string; url: string | null };

function firstError(res: Exclude<ApplicationResult<unknown>, { status: "ok" }>): string {
  if (res.status === "invalid") {
    const first = Object.values(res.fieldErrors).find((v) => v?.length)?.[0];
    return first ?? res.message ?? "That file can't be used.";
  }
  if (res.status === "incomplete") return res.message;
  return res.message;
}

const STATUS_BADGE: Record<KycDocument["status"], { label: string; variant: "warning" | "success" | "danger" }> = {
  pending: { label: "Uploaded, awaiting review", variant: "warning" },
  accepted: { label: "Accepted", variant: "success" },
  rejected: { label: "Not accepted, upload a new one", variant: "danger" },
};

/**
 * KYC / KYB document capture: choose a file or take a photo (front camera for the
 * selfie, rear for documents), compress images on the device, upload straight to the
 * private `kyc` bucket through a signed URL, then record it. Without live accounts it
 * still works as a preview, and says plainly that nothing was sent.
 */
export function KycUploader({
  kind,
  organizationId,
  live,
  document,
  onChange,
  locked = false,
  required = true,
  localAdded = false,
  onLocalChange,
  className,
}: {
  kind: KycKind;
  organizationId?: string | null;
  /** Accounts and storage are live for this user. */
  live: boolean;
  document: KycDocument | null;
  onChange: (doc: KycDocument | null) => void;
  /** Read-only (submitted for review). */
  locked?: boolean;
  required?: boolean;
  /** Preview mode: a file was added on this device earlier (its preview is gone). */
  localAdded?: boolean;
  onLocalChange?: (added: boolean) => void;
  className?: string;
}) {
  const meta = KYC_KIND_META[kind];
  const types = acceptedTypes(kind);
  const headingId = React.useId();
  const [mode, setMode] = React.useState<"file" | "camera">(meta.camera === "user" ? "camera" : "file");
  const [phase, setPhase] = React.useState<Phase>({ kind: "idle" });
  const [replacing, setReplacing] = React.useState(false);
  const [preview, setPreview] = React.useState<Preview | null>(null);
  const [removing, setRemoving] = React.useState(false);
  const lastFile = React.useRef<File | null>(null);
  const creep = React.useRef<ReturnType<typeof setInterval> | null>(null);

  React.useEffect(
    () => () => {
      if (creep.current) clearInterval(creep.current);
    },
    [],
  );
  React.useEffect(
    () => () => {
      if (preview?.url?.startsWith("blob:")) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );

  const stopCreep = () => {
    if (creep.current) clearInterval(creep.current);
    creep.current = null;
  };

  const upload = async (file: File) => {
    lastFile.current = file;
    if (!(types as string[]).includes(file.type)) {
      setPhase({
        kind: "error",
        message: meta.allowPdf ? "Upload a JPG, PNG, WebP or PDF file." : "Upload a photo (JPG, PNG or WebP).",
      });
      return;
    }
    if (file.size > KYC_MAX_BYTES) {
      setPhase({ kind: "error", message: `This file is larger than ${formatBytes(KYC_MAX_BYTES)}.` });
      return;
    }
    const localUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
    const nextPreview: Preview = { name: file.name, size: file.size, type: file.type, url: localUrl };

    if (!live) {
      setPreview(nextPreview);
      setReplacing(false);
      setPhase({ kind: "idle" });
      onLocalChange?.(true);
      return;
    }

    setPhase({ kind: "uploading", progress: 12, label: "Preparing a secure upload…" });
    const contentType = file.type as KycContentType;
    try {
      const req = await createKycUpload({
        kind,
        contentType,
        size: file.size,
        organizationId: organizationId ?? undefined,
      });
      if (req.status !== "ok") {
        if (localUrl) URL.revokeObjectURL(localUrl);
        setPhase({ kind: "error", message: firstError(req) });
        return;
      }
      setPhase({ kind: "uploading", progress: 30, label: "Uploading…" });
      creep.current = setInterval(() => {
        setPhase((p) =>
          p.kind === "uploading" && p.progress < 85 ? { ...p, progress: p.progress + (85 - p.progress) * 0.12 } : p,
        );
      }, 250);
      const { error } = await getSupabaseBrowserClient()
        .storage.from(KYC_BUCKET)
        .uploadToSignedUrl(req.data.path, req.data.token, file, { contentType });
      stopCreep();
      if (error) {
        if (localUrl) URL.revokeObjectURL(localUrl);
        setPhase({ kind: "error", message: "The upload didn't finish. Check your connection and try again." });
        return;
      }
      setPhase({ kind: "uploading", progress: 92, label: "Saving…" });
      const conf = await confirmKycUpload({
        kind,
        path: req.data.path,
        contentType,
        size: file.size,
        organizationId: organizationId ?? undefined,
      });
      if (conf.status !== "ok") {
        if (localUrl) URL.revokeObjectURL(localUrl);
        setPhase({ kind: "error", message: firstError(conf) });
        return;
      }
      setPreview(nextPreview);
      setReplacing(false);
      setPhase({ kind: "idle" });
      onChange(conf.data);
    } catch {
      stopCreep();
      if (localUrl) URL.revokeObjectURL(localUrl);
      setPhase({ kind: "error", message: "We couldn't reach JMS. Check your connection and try again." });
    }
  };

  const remove = async () => {
    if (!live || !document) {
      setPreview(null);
      onLocalChange?.(false);
      if (document) onChange(null);
      return;
    }
    setRemoving(true);
    const res = await removeKycDocument(document.id).catch(() => null);
    setRemoving(false);
    if (!res || res.status !== "ok") {
      setPhase({ kind: "error", message: res ? firstError(res) : "We couldn't remove it. Please try again." });
      return;
    }
    setPreview(null);
    onChange(null);
  };

  const hasFile = Boolean(document || (!live && (preview || localAdded)));
  const showPicker = !locked && (!hasFile || replacing || document?.status === "rejected");
  const shownUrl = preview?.url ?? document?.previewUrl ?? null;
  const isPdf = (preview?.type ?? document?.contentType) === "application/pdf";
  const busy = phase.kind === "uploading";

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "flex flex-col gap-4 rounded-[20px] border bg-slate-50/60 p-4 sm:p-5 dark:bg-white/[0.02]",
        className,
      )}
      data-slot="kyc-uploader"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 id={headingId} className="text-base font-semibold">
            {meta.label}
            {required ? <span className="sr-only"> (required)</span> : null}
          </h3>
          <p className="text-sm text-muted-foreground">{meta.hint}</p>
        </div>
        {document ? (
          <Badge variant={STATUS_BADGE[document.status].variant}>{STATUS_BADGE[document.status].label}</Badge>
        ) : !live && (preview || localAdded) ? (
          <Badge variant="info">On this device only</Badge>
        ) : null}
      </div>

      {hasFile ? (
        <div className="flex items-center gap-3 rounded-2xl border bg-card p-3">
          {shownUrl && !isPdf ? (
            // eslint-disable-next-line @next/next/no-img-element -- signed or local preview, never optimised
            <img
              src={shownUrl}
              alt={`${meta.label} preview`}
              className={cn("size-16 shrink-0 rounded-xl object-cover", kind === "selfie" && "rounded-full")}
            />
          ) : (
            <span className="grid size-16 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
              <FileText className="size-6" aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-sm font-medium">
              <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
              <span className="truncate">
                {preview?.name ?? (document ? meta.label : `${meta.label} added on this device`)}
              </span>
            </p>
            <p className="text-xs text-muted-foreground">
              {preview || document ? formatBytes(preview?.size ?? document?.size ?? 0) : "Preview not kept"}
              {isPdf ? " · PDF" : ""}
            </p>
          </div>
          {locked ? (
            <Lock className="size-4 shrink-0 text-muted-foreground" aria-label="Locked while under review" />
          ) : document?.status !== "accepted" ? (
            <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
              {!replacing ? (
                <Button type="button" size="sm" variant="outline" onClick={() => setReplacing(true)}>
                  Replace
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={remove}
                loading={removing}
                aria-label={`Remove ${meta.label}`}
              >
                <Trash2 aria-hidden />
                <span className="hidden sm:inline">Remove</span>
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {showPicker ? (
        <div className="flex flex-col gap-3">
          <div role="group" aria-label="How to add it" className="inline-flex w-fit rounded-full border bg-card p-1">
            {(
              [
                { id: "file", label: "Upload a file", icon: Upload },
                { id: "camera", label: "Take a photo", icon: Camera },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={mode === m.id}
                onClick={() => setMode(m.id)}
                disabled={busy}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                  mode === m.id
                    ? "bg-blue-700 text-white"
                    : "text-slate-600 hover:bg-accent dark:text-muted-foreground",
                )}
              >
                <m.icon className="size-4" aria-hidden />
                {m.label}
              </button>
            ))}
          </div>

          {mode === "file" ? (
            <FileDrop
              accept={types}
              maxFiles={1}
              maxBytes={KYC_MAX_BYTES}
              value={[]}
              disabled={busy}
              label={replacing ? "Choose a new file" : "Choose a file"}
              description={`${meta.allowPdf ? "JPG, PNG, WebP or PDF" : "JPG, PNG or WebP"}, up to ${formatBytes(KYC_MAX_BYTES)}. Photos are compressed on your device first.`}
              onChange={(files: DroppedFile[]) => {
                const f = files.at(-1)?.file;
                if (f) void upload(f);
              }}
            />
          ) : (
            <CameraCapture
              facing={meta.camera}
              guide={meta.guide}
              label={kind === "selfie" ? "Take selfie" : "Take photo"}
              onCapture={(blob) => {
                const type = blob.type || "image/jpeg";
                const ext = type === "image/webp" ? "webp" : type === "image/png" ? "png" : "jpg";
                void upload(new File([blob], `${kind}.${ext}`, { type }));
              }}
            />
          )}
          {replacing ? (
            <Button type="button" variant="link" className="w-fit" onClick={() => setReplacing(false)}>
              Keep the current file
            </Button>
          ) : null}
        </div>
      ) : null}

      {phase.kind === "uploading" ? (
        <div className="flex flex-col gap-1.5" role="status" aria-live="polite">
          <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-muted-foreground">
            <span>{phase.label}</span>
            <span className="tabular-nums">{Math.round(phase.progress)}%</span>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-muted"
            role="progressbar"
            aria-label={`Uploading ${meta.label}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(phase.progress)}
          >
            <div
              className="h-full rounded-full bg-blue-700 transition-[width] duration-300 motion-reduce:transition-none"
              style={{ width: `${phase.progress}%` }}
            />
          </div>
        </div>
      ) : null}

      {phase.kind === "error" ? (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-2xl border border-danger/30 bg-danger/5 p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="text-[#a51b1b] dark:text-[#f8a3a3]">{phase.message}</span>
          {lastFile.current && live ? (
            <Button type="button" size="sm" variant="outline" onClick={() => void upload(lastFile.current!)}>
              <RefreshCcw aria-hidden /> Retry
            </Button>
          ) : null}
        </div>
      ) : null}

      {!live ? (
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          Uploads open when JMS accounts are live. You can try this step now, but the file stays on this device and
          isn&apos;t sent to JMS.
        </p>
      ) : null}
    </section>
  );
}
