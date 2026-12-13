// Prepares the supplied JMS logo files for the web: trims the empty transparent
// margin and resizes. The artwork itself is untouched (A3: never redraw the logo).
// Source: public/images/logo/*.png (supplied by JMS). Run: pnpm brand:assets
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = fileURLToPath(new URL("..", import.meta.url));
const SRC = `${root}public/images/logo`;
const OUT = `${root}public/brand`;

const jobs = [
  ["Full Color JMS Courier Logistics Logo.png", "jms-logo.png"],
  ["White JMS Courier Logistics Logo.png", "jms-logo-white.png"],
  ["Black JMS Courier Logistics Logo.png", "jms-logo-black.png"],
];

for (const [src, out] of jobs) {
  const trimmed = await sharp(`${SRC}/${src}`).trim({ threshold: 40 }).toBuffer();
  const info = await sharp(trimmed)
    .resize({ width: 640, withoutEnlargement: true })
    .extend({ top: 6, bottom: 6, left: 6, right: 6, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9, palette: true, quality: 90 })
    .toFile(`${OUT}/${out}`);
  console.log(`${out}: ${info.width}×${info.height}, ${(info.size / 1024).toFixed(1)} kB`);
}
