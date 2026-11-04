import { createElement } from "react";
import { getGarment } from "@/lib/garments";
import { canvasToBlob, loadWorkCanvas } from "@/lib/image";
import type { GarmentChoice, GarmentTemplate } from "@/types/tryon";

/** Côté du dessin rasterisé : assez grand pour que le modèle y lise les coutures et le col. */
const DRAWING_SIDE = 768;

function hexToRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function whiteCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D indisponible sur cet appareil.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  return { canvas, ctx };
}

/**
 * Écarts maximaux (par canal) à la couleur du fond, du plus souple au plus strict. Un fond blanc et un vêtement blanc
 * ne diffèrent que de ~10 niveaux : au-delà, le remplissage « fuit » dans le vêtement (mesuré sur une photo de T-shirt blanc).
 */
const BACKGROUND_TOLERANCES = [8, 4, 2];
/** Au-delà, le « fond » mange le vêtement : la tolérance est trop souple pour cette photo. */
const MAX_BACKGROUND_SHARE = 0.85;

/**
 * Repère le fond d'une photo de vêtement à plat : la zone de couleur proche de celle des coins, connectée aux bords.
 * Un seuil de blancheur ne suffit pas (un T-shirt blanc serait pris pour du fond) ; le remplissage depuis les bords
 * s'arrête au contour du vêtement, même blanc, car son ombre le sépare du fond.
 */
function backgroundMask(px: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const at = (x: number, y: number) => (y * width + x) * 4;
  const corners = [at(0, 0), at(width - 1, 0), at(0, height - 1), at(width - 1, height - 1)];
  const bg = [0, 1, 2].map((c) => corners.reduce((sum, i) => sum + px[i + c], 0) / corners.length);

  let mask = new Uint8Array(0);
  for (const tolerance of BACKGROUND_TOLERANCES) {
    mask = new Uint8Array(width * height);
    const stack: number[] = [];
    const push = (x: number, y: number) => {
      const n = y * width + x;
      if (mask[n]) return;
      const i = n * 4;
      if (
        Math.abs(px[i] - bg[0]) <= tolerance &&
        Math.abs(px[i + 1] - bg[1]) <= tolerance &&
        Math.abs(px[i + 2] - bg[2]) <= tolerance
      ) {
        mask[n] = 1;
        stack.push(n);
      }
    };
    for (let x = 0; x < width; x++) {
      push(x, 0);
      push(x, height - 1);
    }
    for (let y = 0; y < height; y++) {
      push(0, y);
      push(width - 1, y);
    }
    let size = stack.length;
    while (stack.length) {
      const n = stack.pop() as number;
      const x = n % width;
      const y = (n - x) / width;
      const before = stack.length;
      if (x > 0) push(x - 1, y);
      if (x < width - 1) push(x + 1, y);
      if (y > 0) push(x, y - 1);
      if (y < height - 1) push(x, y + 1);
      size += stack.length - before;
    }
    if (size / (width * height) <= MAX_BACKGROUND_SHARE) break;
  }
  return mask;
}

/**
 * Change la couleur d'un vêtement photographié à plat sur fond uni, en gardant ses ombres, ses plis et ses motifs :
 * la luminosité de chaque pixel module la couleur choisie. Le fond n'est pas touché.
 */
async function recolor(source: Blob, hex: string): Promise<Blob> {
  const work = await loadWorkCanvas(source);
  const { canvas, ctx } = whiteCanvas(work.width, work.height);
  ctx.drawImage(work, 0, 0);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = img.data;
  const [tr, tg, tb] = hexToRgb(hex);
  const background = backgroundMask(px, canvas.width, canvas.height);

  // Luminosité moyenne du vêtement : c'est elle qui devient « la couleur choisie », le reste donne le relief.
  let sum = 0;
  let count = 0;
  for (let n = 0; n < background.length; n++) {
    if (background[n]) continue;
    const i = n * 4;
    sum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    count++;
  }
  const mean = count > 0 ? Math.max(sum / count, 40) : 128;

  for (let n = 0; n < background.length; n++) {
    if (background[n]) continue;
    const i = n * 4;
    const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    // Relief atténué (^0.85) : évite des ombres trop dures sur les couleurs sombres.
    const k = Math.pow(lum / mean, 0.85);
    px[i] = Math.min(255, tr * k);
    px[i + 1] = Math.min(255, tg * k);
    px[i + 2] = Math.min(255, tb * k);
  }
  ctx.putImageData(img, 0, 0);
  return canvasToBlob(canvas, "image/jpeg", 0.92);
}

/** Dessine le vêtement à plat du catalogue (SVG) dans la couleur choisie, sur fond blanc. */
async function rasterizeDrawing(template: GarmentTemplate, hex: string): Promise<Blob> {
  // Chargés à la demande : ni le rendu serveur de React ni les dessins ne pèsent sur le chargement de la page.
  const [{ renderToStaticMarkup }, { GarmentFlat }] = await Promise.all([
    import("react-dom/server"),
    import("@/components/tryon/GarmentFlat"),
  ]);
  const markup = renderToStaticMarkup(createElement(GarmentFlat, { shape: template.shape, color: hex }))
    // Le modèle recopie ce qu'il voit : sans reflets de vignette et avec des contours discrets, le tissu reste uni.
    .replace(/<path[^>]*stroke="rgba\(255,255,255,0\.28\)"[^>]*>(<\/path>)?/g, "")
    .replaceAll('stroke="rgba(0,0,0,0.32)"', 'stroke="rgba(0,0,0,0.12)"');
  const svg = markup.replace("<svg ", `<svg xmlns="http://www.w3.org/2000/svg" width="${DRAWING_SIDE}" height="${DRAWING_SIDE}" `);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    // Le dessin occupe 90 % du cadre : une marge blanche, comme sur une photo de catalogue.
    const { canvas, ctx } = whiteCanvas(DRAWING_SIDE, DRAWING_SIDE);
    const size = DRAWING_SIDE * 0.9;
    const offset = (DRAWING_SIDE - size) / 2;
    ctx.drawImage(img, offset, offset, size, size);
    return await canvasToBlob(canvas, "image/jpeg", 0.92);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Photo du vêtement à envoyer au moteur, dans la couleur choisie :
 * la photo importée (recolorée si une couleur est choisie), la photo du catalogue, ou à défaut le dessin du catalogue.
 */
export async function garmentImage(choice: GarmentChoice): Promise<Blob> {
  const template = getGarment(choice.templateId);

  if (choice.upload) {
    return choice.color ? recolor(choice.upload.blob, choice.color.hex) : choice.upload.blob;
  }
  if (!template) throw new Error("Vêtement inconnu.");

  const color = choice.color ?? template.defaultColor;
  if (template.photo) {
    const res = await fetch(template.photo);
    if (!res.ok) throw new Error("Photo du vêtement introuvable.");
    const photo = await res.blob();
    return color.hex === template.defaultColor.hex ? photo : recolor(photo, color.hex);
  }
  return rasterizeDrawing(template, color.hex);
}
