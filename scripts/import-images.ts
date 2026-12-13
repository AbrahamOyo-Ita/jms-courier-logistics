import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

import { imageManifest } from "../src/content/image-manifest";

const root = process.cwd();
const publicRoot = path.resolve(root, "public");
const generatedBlurData: Record<string, { desktop: string; mobile?: string }> = {};

function resolveSource(sourcePath: string): string {
  const absolute = path.resolve(root, sourcePath);
  if (!absolute.startsWith(`${root}${path.sep}`)) {
    throw new Error(`Source path escapes repository: ${sourcePath}`);
  }
  return absolute;
}

function resolvePublic(publicPath: string): string {
  if (!publicPath.startsWith("/images/") || publicPath.includes("..")) {
    throw new Error(`Image output must be under /images/: ${publicPath}`);
  }
  const absolute = path.resolve(publicRoot, publicPath.replace(/^\/+/, ""));
  if (!absolute.startsWith(`${publicRoot}${path.sep}`)) {
    throw new Error(`Output path escapes public directory: ${publicPath}`);
  }
  return absolute;
}

function imageFormat(outputPath: string): "avif" | "webp" | "jpeg" | "png" {
  const ext = path.extname(outputPath).toLowerCase();
  if (ext === ".avif") return "avif";
  if (ext === ".webp") return "webp";
  if (ext === ".jpg" || ext === ".jpeg") return "jpeg";
  if (ext === ".png") return "png";
  throw new Error(`Unsupported output extension: ${outputPath}`);
}

async function encode(
  sourcePath: string,
  outputPath: string,
  dimensions: { width: number; height: number },
  maxBytes: number,
): Promise<{ width: number; height: number; bytes: number }> {
  const format = imageFormat(outputPath);
  const aspect = dimensions.width / dimensions.height;
  let width = dimensions.width;
  let quality = format === "avif" ? 58 : format === "webp" ? 80 : 86;
  let output = Buffer.alloc(0);
  let outputWidth = width;
  let outputHeight = Math.round(width / aspect);

  for (let attempt = 0; attempt < 12; attempt += 1) {
    outputWidth = width;
    outputHeight = Math.round(width / aspect);
    let pipeline = sharp(sourcePath)
      .rotate()
      .resize(outputWidth, outputHeight, {
        fit: "cover",
        position: "centre",
        withoutEnlargement: true,
      });

    if (format === "avif") pipeline = pipeline.avif({ quality, effort: 6 });
    else if (format === "webp") pipeline = pipeline.webp({ quality, effort: 5, smartSubsample: true });
    else if (format === "jpeg") pipeline = pipeline.jpeg({ quality, mozjpeg: true });
    else pipeline = pipeline.png({ compressionLevel: 9, effort: 10 });

    output = await pipeline.toBuffer();
    if (output.byteLength <= maxBytes) break;

    if (quality > 40 && format !== "png") {
      quality = Math.max(40, quality - 6);
    } else {
      const nextWidth = Math.floor(width * 0.9);
      if (nextWidth < 640 || nextWidth === width) break;
      width = nextWidth;
      quality = format === "avif" ? 52 : format === "webp" ? 74 : 82;
    }
  }

  if (output.byteLength > maxBytes) {
    throw new Error(`${outputPath} is ${(output.byteLength / 1024).toFixed(1)} KB; limit is ${(maxBytes / 1024).toFixed(0)} KB`);
  }

  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, output);
  return { width: outputWidth, height: outputHeight, bytes: output.byteLength };
}

async function blurDataUrl(sourcePath: string): Promise<string> {
  const tiny = await sharp(sourcePath)
    .rotate()
    .resize(24, 24, { fit: "inside" })
    .blur(2)
    .jpeg({ quality: 38, mozjpeg: true })
    .toBuffer();
  return `data:image/jpeg;base64,${tiny.toString("base64")}`;
}

async function main(): Promise<void> {
  let failed = 0;

  for (const entry of imageManifest) {
    try {
      const sourcePath = resolveSource(entry.sourcePath);
      const maxBytes = entry.aspectRatio === "3:2" ? 300 * 1024 : 400 * 1024;
      const primary = await encode(sourcePath, resolvePublic(entry.path), entry.dimensions, maxBytes);
      const webp = await encode(sourcePath, resolvePublic(entry.webpPath), entry.dimensions, maxBytes);
      const blur: { desktop: string; mobile?: string } = { desktop: await blurDataUrl(sourcePath) };

      if (entry.mobileSourcePath && entry.mobilePath) {
        const mobileSource = resolveSource(entry.mobileSourcePath);
        const mobileDimensions = entry.mobileDimensions ?? entry.dimensions;
        const mobileWebpPath = entry.mobileWebpPath ?? entry.mobilePath.replace(/\.avif$/i, ".webp");
        await encode(mobileSource, resolvePublic(entry.mobilePath), mobileDimensions, 400 * 1024);
        await encode(mobileSource, resolvePublic(mobileWebpPath), mobileDimensions, 400 * 1024);
        blur.mobile = await blurDataUrl(mobileSource);
      }

      generatedBlurData[entry.key] = blur;
      console.log(
        `${entry.status.padEnd(12)} ${entry.key}: AVIF ${(primary.bytes / 1024).toFixed(1)} KB, WebP ${(webp.bytes / 1024).toFixed(1)} KB`,
      );
    } catch (error) {
      failed += 1;
      console.error(`FAILED       ${entry.key}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  const blurModule = [
    "/* Generated by scripts/import-images.ts. Do not edit by hand. */",
    "export type ImageBlurData = Readonly<{ desktop: string; mobile?: string }>;",
    `export const imageBlurData: Readonly<Record<string, ImageBlurData>> = ${JSON.stringify(generatedBlurData, null, 2)};`,
    "",
  ].join("\n");
  await writeFile(path.join(root, "src/content/image-blurdata.ts"), blurModule);

  if (failed > 0) {
    console.error(`Image import finished with ${failed} failure${failed === 1 ? "" : "s"}.`);
    process.exitCode = 1;
  } else {
    console.log(`Imported ${imageManifest.length} manifest image${imageManifest.length === 1 ? "" : "s"}.`);
  }
}

void main();
