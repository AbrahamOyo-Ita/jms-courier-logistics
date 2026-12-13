#!/usr/bin/env node
/**
 * Generates PWA icons and iOS splash screens from public/brand/jms-mark.svg.
 * Run `pnpm pwa:assets` after replacing the placeholder mark with the real logo mark.
 *
 * Outputs (public/icons/):
 *   icon-192.png, icon-512.png            "any" purpose
 *   maskable-512.png                      content inside the 80% safe zone
 *   apple-touch-icon.png (180)            iOS home screen
 *   shortcut-*.png (96)                   manifest shortcuts
 *   splash/apple-splash-{w}x{h}.png       iOS startup images (portrait)
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "public/icons");
const BRAND_BLUE = "#1B3FA0";
const WHITE = "#FFFFFF";

// Keep in sync with src/lib/pwa/splash.ts
const SPLASH = [
  [1320, 2868],
  [1206, 2622],
  [1290, 2796],
  [1179, 2556],
  [1284, 2778],
  [1170, 2532],
  [1125, 2436],
  [1242, 2688],
  [828, 1792],
  [1242, 2208],
  [750, 1334],
  [640, 1136],
];

const SHORTCUTS = {
  track: `<path d="M12 22s-8-4.5-8-11.8A8 8 0 0 1 12 2a8 8 0 0 1 8 8.2c0 7.3-8 11.8-8 11.8z"/><circle cx="12" cy="10" r="3"/>`,
  send: `<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>`,
  rider: `<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6h2l3 7.5"/><path d="M5.5 17.5 9 11h6l3.5 6.5"/>`,
};

const markSvg = await readFile(path.join(root, "public/brand/jms-mark.svg"));

async function mark(size) {
  return sharp(markSvg, { density: 384 }).resize(size, size).png().toBuffer();
}

async function padded(size, scale, bg) {
  const inner = Math.round(size * scale);
  return sharp({ create: { width: size, height: size, channels: 4, background: bg } })
    .composite([{ input: await mark(inner), gravity: "centre" }])
    .png()
    .toBuffer();
}

async function roundedMark(size, radiusRatio = 0.22) {
  const r = Math.round(size * radiusRatio);
  const mask = Buffer.from(
    `<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}" ry="${r}"/></svg>`,
  );
  return sharp(await mark(size))
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
}

await mkdir(path.join(out, "splash"), { recursive: true });

await writeFile(path.join(out, "icon-192.png"), await mark(192));
await writeFile(path.join(out, "icon-512.png"), await mark(512));
// Maskable: keep the mark inside the 80% safe zone on a full-bleed brand background.
await writeFile(path.join(out, "maskable-512.png"), await padded(512, 0.8, BRAND_BLUE));
await writeFile(path.join(out, "apple-touch-icon.png"), await mark(180));
await writeFile(path.join(root, "src/app/icon.png"), await mark(64));

for (const [name, body] of Object.entries(SHORTCUTS)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="24" fill="${BRAND_BLUE}"/><g transform="translate(24 24) scale(2)" fill="none" stroke="${WHITE}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
  await writeFile(path.join(out, `shortcut-${name}.png`), await sharp(Buffer.from(svg)).png().toBuffer());
}

for (const [w, h] of SPLASH) {
  const iconSize = Math.round(Math.min(w, h) * 0.28);
  const img = await sharp({ create: { width: w, height: h, channels: 4, background: WHITE } })
    .composite([{ input: await roundedMark(iconSize), gravity: "centre" }])
    .png({ compressionLevel: 9 })
    .toBuffer();
  await writeFile(path.join(out, "splash", `apple-splash-${w}x${h}.png`), img);
}

console.log(`PWA assets written to ${path.relative(root, out)}`);
