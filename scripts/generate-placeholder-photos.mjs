#!/usr/bin/env node
/**
 * Generates clearly labelled PLACEHOLDER images standing in for the licensed
 * photography JMS will supply (BUILD_PROMPT PART C item 8). Each frame shows the
 * shot-list subject as a caption so nobody mistakes it for a real photo.
 *
 * Replace files in public/images/** with real photos of the same name (any size
 * ≥ the one generated here); no code changes needed.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function iconSvg(name) {
  let src = await readFile(path.join(root, `node_modules/lucide-react/dist/esm/icons/${name}.mjs`), "utf8");
  // Some icons are aliases: `export { default } from './other.mjs'`.
  const alias = src.match(/from '\.\/(.+?)\.mjs'/);
  if (!src.includes("__iconData") && alias) return iconSvg(alias[1]);
  const literal = src.slice(
    src.indexOf("{", src.indexOf("__iconData")),
    src.indexOf("};", src.indexOf("__iconData")) + 1,
  );
  const data = new Function(`return (${literal});`)();
  return data.node
    .map(([tag, attrs]) => {
      const a = Object.entries(attrs)
        .filter(([k]) => k !== "key")
        .map(([k, v]) => `${k}="${v}"`)
        .join(" ");
      return `<${tag} ${a}/>`;
    })
    .join("");
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** Palette pairs per frame so consecutive hero slides are visibly different. */
const TONES = [
  ["#0A1A3F", "#2450C4"],
  ["#06122E", "#142F7A"],
  ["#0A1A3F", "#1B3FA0"],
  ["#0F2050", "#2E63E6"],
  ["#06122E", "#2450C4"],
  ["#0A1A3F", "#142F7A"],
  ["#102458", "#1B3FA0"],
  ["#06122E", "#1B3FA0"],
  ["#0A1A3F", "#2E63E6"],
  ["#06122E", "#142F7A"],
];

async function frame({
  file,
  width,
  height,
  icon,
  caption,
  tone = 0,
  iconScale = 0.5,
  iconAnchor = "right",
  labelAt = [0.04, 0.045],
}) {
  const [from, to] = TONES[tone % TONES.length];
  const glyph = await iconSvg(icon);
  const size = Math.round(Math.min(width, height) * iconScale);
  const ix = iconAnchor === "right" ? width - size - width * 0.08 : (width - size) / 2;
  const iy = iconAnchor === "right" ? height * 0.14 : (height - size) / 2 - height * 0.05;
  const font = Math.max(16, Math.round(width / 70));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <defs>
    <linearGradient id="g" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.78" cy="0.3" r="0.55">
      <stop offset="0" stop-color="#F2A900" stop-opacity="0.22"/><stop offset="1" stop-color="#F2A900" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M48 0H0V48" fill="none" stroke="#FFFFFF" stroke-opacity="0.05"/>
    </pattern>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <rect width="100%" height="100%" fill="url(#grid)"/>
  <rect width="100%" height="100%" fill="url(#glow)"/>
  <g transform="translate(${ix} ${iy}) scale(${size / 24})" fill="none" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="${(4 * 24) / size}" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>
  <g font-family="Arial, Helvetica, sans-serif" fill="#FFFFFF">
    <rect x="${width * labelAt[0]}" y="${height * labelAt[1]}" rx="${font}" width="${font * 13}" height="${font * 2}" fill="#F2A900" fill-opacity="0.9"/>
    <text x="${width * labelAt[0] + font * 0.9}" y="${height * labelAt[1] + font * 1.35}" font-size="${font * 0.85}" font-weight="700" fill="#06122E" letter-spacing="2">PHOTO PLACEHOLDER</text>
    <text x="${width * labelAt[0]}" y="${height * labelAt[1] + font * 3.6}" font-size="${font}" fill-opacity="0.75">${esc(caption)}</text>
  </g>
</svg>`;
  const out = path.join(root, "public/images", file);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, await sharp(Buffer.from(svg)).jpeg({ quality: 78, mozjpeg: true }).toBuffer());
}

const HERO = [
  ["plane-takeoff", "Cargo plane on an apron at dusk being loaded"],
  ["ship", "Container ship and cranes at a West African port"],
  ["truck", "Freight truck on an open highway at sunrise"],
  ["truck", "White JMS-style van on a busy Nigerian city street"],
  ["bike", "Dispatch rider on a motorcycle in city traffic"],
  ["scan-barcode", "Hub staff scanning parcels on a sorting line"],
  ["hand-helping", "Courier handing a parcel to a smiling customer at a door"],
  ["forklift", "Warehouse aisles with stacked boxes and a forklift"],
  ["smartphone", "Person holding a phone with a tracking screen, parcel in hand"],
  ["container", "Air cargo containers and pallets on a tarmac"],
];

for (const [i, [icon, caption]] of HERO.entries()) {
  await frame({
    file: `hero/hero-${String(i + 1).padStart(2, "0")}.jpg`,
    width: 2400,
    height: 1500,
    icon,
    caption,
    tone: i,
    labelAt: [0.52, 0.17],
  });
}

const SERVICES = [
  ["local-pickup", "bike", "Rider collecting a parcel in Calabar"],
  ["nationwide", "truck", "Delivery van on a Nigerian highway"],
  ["international", "plane", "Air cargo being loaded"],
  ["door-to-door", "hand-helping", "Parcel handed over at a front door"],
  ["business", "boxes", "Corporate mailroom with outgoing parcels"],
  ["collection", "package", "Customer dropping off a parcel at a JMS office"],
  ["express", "package-check", "Express parcel with priority label"],
  ["freight", "container", "Freight pallets ready for loading"],
  ["ecommerce", "smartphone", "Online order packed for delivery"],
  ["buy-and-ship", "ship", "Overseas purchase arriving at the hub"],
];
for (const [i, [slug, icon, caption]] of SERVICES.entries()) {
  await frame({
    file: `services/${slug}.jpg`,
    width: 960,
    height: 600,
    icon,
    caption,
    tone: i + 3,
    iconScale: 0.55,
    iconAnchor: "center",
  });
}

await frame({
  file: "home/proof-rider.jpg",
  width: 900,
  height: 1200,
  icon: "bike",
  caption: "JMS rider with a branded vehicle",
  tone: 4,
  iconScale: 0.6,
  iconAnchor: "center",
});

console.log("Placeholder photos written to public/images");
