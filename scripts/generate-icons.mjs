// Génère les icônes PNG de la PWA à partir de public/icon.svg (npm run icons).
// Android exige du PNG 192/512 ; l'icône « maskable » reçoit une marge pour survivre au découpage (zone sûre = 80 %).
import { mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "icons");
const svg = await readFile(join(root, "public", "icon.svg"));
const BACKGROUND = "#0c0a09";

await mkdir(outDir, { recursive: true });

async function plain(size, name) {
  await sharp(svg, { density: 384 }).resize(size, size).png().toFile(join(outDir, name));
}

async function maskable(size, name) {
  const inner = Math.round(size * 0.8);
  const glyph = await sharp(svg, { density: 384 }).resize(inner, inner).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: BACKGROUND } })
    .composite([{ input: glyph, gravity: "centre" }])
    .png()
    .toFile(join(outDir, name));
}

await plain(192, "icon-192.png");
await plain(512, "icon-512.png");
await plain(180, "apple-touch-icon.png");
await maskable(512, "icon-maskable-512.png");
console.log("Icônes générées dans public/icons");
