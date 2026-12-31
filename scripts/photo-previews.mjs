// Tiny blurred previews of the hero photographs, shown until the photograph itself arrives.
// Run after adding or replacing one: node scripts/photo-previews.mjs
import { readdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const dir = "public/images/hero";
const lines = [];
for (const file of (await readdir(dir)).filter((f) => f.endsWith(".jpg")).sort()) {
  const small = await sharp(`${dir}/${file}`).resize(20).webp({ quality: 40 }).toBuffer();
  lines.push(`  "/images/hero/${file}":\n    "data:image/webp;base64,${small.toString("base64")}",`);
}
await writeFile(
  "src/lib/marketing/photo-previews.ts",
  `/** Made by scripts/photo-previews.mjs. Do not edit by hand. */\nexport const PHOTO_PREVIEWS: Record<string, string> = {\n${lines.join("\n")}\n};\n`,
);
console.log(`${lines.length} previews`);
