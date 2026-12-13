"use client";

import * as React from "react";
import { FileText, ImageIcon, Loader2, UploadCloud, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { compressImage, formatBytes } from "@/lib/media/compress-image";

export type DroppedFile = { id: string; file: File; previewUrl?: string };

type FileDropProps = {
  /** MIME types or extensions, e.g. ["image/*", "application/pdf"]. */
  accept?: string[];
  maxFiles?: number;
  /** Per-file limit after compression. */
  maxBytes?: number;
  /** Compress images in the browser before handing them over. Default true. */
  compress?: boolean;
  value: DroppedFile[];
  onChange: (files: DroppedFile[]) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
};

function matchesAccept(file: File, accept: string[]) {
  if (accept.length === 0) return true;
  return accept.some((a) => {
    if (a.endsWith("/*")) return file.type.startsWith(a.slice(0, -1));
    if (a.startsWith(".")) return file.name.toLowerCase().endsWith(a.toLowerCase());
    return file.type === a;
  });
}

/**
 * Drag-and-drop (desktop) or tap-to-choose (mobile) uploader. Validates type and size
 * and compresses images client-side; uploading to Supabase Storage happens in the caller.
 */
function FileDrop({
  accept = ["image/*", "application/pdf"],
  maxFiles = 5,
  maxBytes = 10 * 1024 * 1024,
  compress = true,
  value,
  onChange,
  label = "Upload files",
  description,
  disabled,
  id,
  className,
}: FileDropProps) {
  const inputId = React.useId();
  const [dragging, setDragging] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<string[]>([]);

  React.useEffect(
    () => () => value.forEach((f) => f.previewUrl && URL.revokeObjectURL(f.previewUrl)),
    // Revoke only on unmount; removed files are revoked in remove().
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const add = async (list: FileList | File[]) => {
    const incoming = Array.from(list);
    const errs: string[] = [];
    const room = maxFiles - value.length;
    if (incoming.length > room) errs.push(`You can add ${room} more file${room === 1 ? "" : "s"} (max ${maxFiles}).`);
    setBusy(true);
    const accepted: DroppedFile[] = [];
    for (const original of incoming.slice(0, Math.max(room, 0))) {
      if (!matchesAccept(original, accept)) {
        errs.push(`${original.name}: this file type is not allowed.`);
        continue;
      }
      let file = original;
      if (compress && original.type.startsWith("image/")) {
        const blob = await compressImage(original);
        if (blob !== original) {
          const ext = blob.type === "image/webp" ? "webp" : "jpg";
          file = new File([blob], original.name.replace(/\.[^.]+$/, "") + `.${ext}`, { type: blob.type });
        }
      }
      if (file.size > maxBytes) {
        errs.push(`${original.name}: larger than ${formatBytes(maxBytes)}.`);
        continue;
      }
      accepted.push({
        id: crypto.randomUUID(),
        file,
        previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined,
      });
    }
    setBusy(false);
    setErrors(errs);
    if (accepted.length) onChange([...value, ...accepted]);
  };

  const remove = (fid: string) => {
    const f = value.find((v) => v.id === fid);
    if (f?.previewUrl) URL.revokeObjectURL(f.previewUrl);
    onChange(value.filter((v) => v.id !== fid));
  };

  return (
    <div className={cn("flex flex-col gap-3", className)} data-slot="file-drop">
      <label
        htmlFor={id ?? inputId}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) void add(e.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed bg-card px-6 py-8 text-center transition-colors",
          "focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/40 hover:border-primary/50 hover:bg-accent/40",
          dragging && "border-primary bg-accent",
          disabled && "pointer-events-none opacity-50",
        )}
      >
        <span className="grid size-12 place-items-center rounded-full bg-accent text-accent-foreground">
          {busy ? (
            <Loader2 className="size-5 animate-spin" aria-hidden />
          ) : (
            <UploadCloud className="size-5" aria-hidden />
          )}
        </span>
        <span className="font-medium">{label}</span>
        <span className="text-sm text-muted-foreground">
          {description ?? `Drag files here or tap to choose. Up to ${maxFiles} files, ${formatBytes(maxBytes)} each.`}
        </span>
        <input
          id={id ?? inputId}
          type="file"
          multiple={maxFiles > 1}
          accept={accept.join(",")}
          disabled={disabled}
          className="sr-only"
          onChange={(e) => {
            if (e.target.files) void add(e.target.files);
            e.target.value = "";
          }}
        />
      </label>

      {errors.length ? (
        <ul role="alert" className="flex flex-col gap-1 text-sm text-danger dark:text-[#f8a3a3]">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : null}

      {value.length ? (
        <ul className="grid gap-2 sm:grid-cols-2" aria-label="Selected files">
          {value.map((f) => (
            <li key={f.id} className="flex items-center gap-3 rounded-xl border bg-card p-2 pr-1">
              {f.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- local blob preview
                <img src={f.previewUrl} alt="" className="size-11 rounded-lg object-cover" />
              ) : (
                <span className="grid size-11 place-items-center rounded-lg bg-muted">
                  {f.file.type === "application/pdf" ? (
                    <FileText className="size-5" aria-hidden />
                  ) : (
                    <ImageIcon className="size-5" aria-hidden />
                  )}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{f.file.name}</span>
                <span className="text-xs text-muted-foreground">{formatBytes(f.file.size)}</span>
              </span>
              <button
                type="button"
                onClick={() => remove(f.id)}
                className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                aria-label={`Remove ${f.file.name}`}
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export { FileDrop };
