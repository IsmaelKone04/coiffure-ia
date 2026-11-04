// Copie les binaires WASM de MediaPipe dans public/ pour les servir depuis notre propre origine
// (pas de dépendance à un CDN, version toujours alignée sur le paquet installé).
import { cp, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";

const src = "node_modules/@mediapipe/tasks-vision/wasm";
const dest = "public/mediapipe/wasm";

if (!existsSync(src)) {
  console.warn("[mediapipe] wasm introuvable, copie ignorée.");
} else {
  await mkdir(dest, { recursive: true });
  await cp(src, dest, { recursive: true });
  console.log("[mediapipe] wasm copié dans", dest);
}
