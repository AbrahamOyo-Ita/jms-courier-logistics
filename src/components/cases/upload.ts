"use client";

import { compressImage } from "@/lib/media/compress-image";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export const ACCEPTED_FILES = "image/jpeg,image/png,image/webp,application/pdf";
type Accepted = "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
const ACCEPTED = new Set<string>(ACCEPTED_FILES.split(","));

/** Compress photos, then return the blob and its allowed content type (null if unsupported). */
export async function prepareFile(file: File): Promise<{ blob: Blob; contentType: Accepted } | null> {
  if (!ACCEPTED.has(file.type)) return null;
  const blob = file.type.startsWith("image/") ? await compressImage(file) : file;
  const contentType = (ACCEPTED.has(blob.type) ? blob.type : file.type) as Accepted;
  if (blob.size > 10 * 1024 * 1024) return null;
  return { blob, contentType };
}

/** Upload straight to a private bucket through a server-issued signed upload URL. */
export async function uploadSigned(bucket: string, path: string, token: string, blob: Blob, contentType: string) {
  const { error } = await getSupabaseBrowserClient().storage.from(bucket).uploadToSignedUrl(path, token, blob, { contentType });
  return !error;
}
