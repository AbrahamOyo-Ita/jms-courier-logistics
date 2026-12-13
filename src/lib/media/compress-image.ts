/**
 * Client-side image compression before upload (A4: "image compression on the client").
 * Downscales so the longest edge is at most `maxEdge` and re-encodes as WebP (JPEG
 * fallback where the browser cannot encode WebP, e.g. older Safari).
 */

export type CompressOptions = {
  maxEdge?: number;
  quality?: number;
  /** Skip files already smaller than this many bytes. */
  skipBelowBytes?: number;
};

export function fitWithin(width: number, height: number, maxEdge: number) {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const scale = maxEdge / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export async function compressImage(file: Blob, opts: CompressOptions = {}): Promise<Blob> {
  const { maxEdge = 1920, quality = 0.82, skipBelowBytes = 300_000 } = opts;
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return file;
  if (file.size < skipBelowBytes) return file;

  // `imageOrientation: from-image` applies EXIF rotation from phone cameras.
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const { width, height } = fitWithin(bitmap.width, bitmap.height, maxEdge);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  let out = await encode("image/webp");
  if (!out || out.type !== "image/webp") out = await encode("image/jpeg");
  // Never return something larger than the original.
  return out && out.size < file.size ? out : file;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
