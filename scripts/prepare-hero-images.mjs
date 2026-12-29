// Prepares the supplied hero photos for the web. The originals are ~2 MB PNGs, which made
// next/image's first AVIF encode take many seconds per size (slow first paint for real
// visitors). This writes compressed progressive JPEGs with URL-safe names; next/image then
// serves AVIF/WebP from these much smaller sources.
// Source: assets/hero-originals/*.png (supplied by JMS). Run: pnpm hero:images
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = fileURLToPath(new URL("..", import.meta.url));
const SRC = `${root}assets/hero-originals`;
const OUT = `${root}public/images/hero`;

const slug = (name) =>
  name
    .replace(/\.png$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

for (const file of readdirSync(SRC).filter((f) => f.endsWith(".png"))) {
  const out = `${slug(file)}.jpg`;
  const info = await sharp(`${SRC}/${file}`)
    .resize({ width: 1920, withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true, progressive: true })
    .toFile(`${OUT}/${out}`);
  console.log(`${out}: ${info.width}×${info.height}, ${(info.size / 1024).toFixed(0)} kB`);
}
