import { existsSync } from "node:fs";
import path from "node:path";

import { imageManifest } from "../src/content/image-manifest";

const root = process.cwd();
const publicRoot = path.resolve(root, "public");

function resolvePublic(publicPath: string): string {
  return path.resolve(publicRoot, publicPath.replace(/^\/+/, ""));
}

function resolveSource(sourcePath: string): string {
  return path.resolve(root, sourcePath);
}

const groups = new Map<string, { generated: number; needsReview: number; missing: number }>();
const missing: { key: string; paths: string[] }[] = [];
const needsReview: string[] = [];
const generated: string[] = [];

for (const asset of imageManifest) {
  const section = asset.section;
  const group = groups.get(section) ?? { generated: 0, needsReview: 0, missing: 0 };
  const outputs = [asset.path, asset.webpPath, asset.mobilePath, asset.mobileWebpPath].filter(
    (value): value is string => Boolean(value),
  );
  const absent = outputs.filter((output) => !existsSync(resolvePublic(output)));
  const absentSources = [asset.sourcePath, asset.mobileSourcePath]
    .filter((value): value is string => Boolean(value))
    .filter((source) => !existsSync(resolveSource(source)));

  if (absent.length > 0 || absentSources.length > 0 || asset.status === "missing") {
    group.missing += 1;
    missing.push({ key: asset.key, paths: [...absent, ...absentSources.map((source) => `source: ${source}`)] });
  } else if (asset.status === "needs review") {
    group.needsReview += 1;
    needsReview.push(asset.key);
  } else {
    group.generated += 1;
    generated.push(asset.key);
  }
  groups.set(section, group);
}

console.log("Image asset report");
console.log(`Generated: ${generated.length}`);
console.log(`Needs review: ${needsReview.length}`);
console.log(`Missing: ${missing.length}`);

for (const [section, counts] of groups) {
  console.log(
    `${section}: generated ${counts.generated}, needs review ${counts.needsReview}, missing ${counts.missing}`,
  );
}

if (needsReview.length > 0) console.log(`Needs review list: ${needsReview.join(", ")}`);
if (missing.length > 0) {
  console.log("Missing paths:");
  for (const entry of missing) console.log(`- ${entry.key}: ${entry.paths.join(", ")}`);
}

if (missing.length > 0) process.exitCode = 1;
