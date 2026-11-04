import type { FaceDetector, ImageSegmenter } from "@mediapipe/tasks-vision";
import { canvasToBlob } from "@/lib/image";
import { assessPhoto, type FaceBox, type PhotoIssue } from "@/lib/photoQuality";
import type { HairReach } from "@/types/studio";

const WASM_PATH = "/mediapipe/wasm";
const MODEL_PATH = "/models/hair_segmenter.tflite";
const FACE_MODEL_PATH = "/models/face_detector.tflite";

/** Indice de la classe « cheveux » dans le masque de catégories du modèle hair_segmenter (0 = fond). */
const HAIR_CLASS = 1;

/** En dessous, on considère qu'aucune chevelure n'a été trouvée. */
const MIN_COVERAGE = 0.01;

/** Ellipse du visage par rapport à la boîte du détecteur (centre vertical, demi-axes), réglée sur des portraits. */
const FACE_CENTER_Y = 0.42;
const FACE_RX = 0.62;
const FACE_RY = 0.78;

/** Ellipse qui englobe le visage (front, joues, menton), en pixels de l'image de travail. Jamais repeinte. */
export interface FaceEllipse {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export interface HairMask {
  /** Masque noir & blanc (blanc = zone à repeindre), même dimensions que l'image de travail. */
  blob: Blob;
  width: number;
  height: number;
  /** Part de l'image couverte par les cheveux, entre 0 et 1. */
  coverage: number;
  /** Mêmes cheveux que `blob`, en binaire (1 octet par pixel) : base de l'élargissement par coiffure. */
  hair: Uint8Array;
  /** Visage détecté, ou null si la détection a échoué (les coiffures longues retombent alors sur `blob`). */
  face: FaceEllipse | null;
  /** Avertissements sur la photo (visage absent, trop petit, photo sombre…). Ils ne bloquent pas l'essai. */
  issues: PhotoIssue[];
}

export class NoHairError extends Error {
  constructor() {
    super("Aucune chevelure détectée. Photo de face, cheveux dégagés et bien éclairés.");
  }
}

// Le modèle (~0,8 Mo) et le WASM (~10 Mo) ne se chargent qu'une fois, au premier usage.
let segmenterPromise: Promise<ImageSegmenter> | null = null;

async function createSegmenter(): Promise<ImageSegmenter> {
  const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
  const options = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath: MODEL_PATH, delegate },
    runningMode: "IMAGE" as const,
    outputCategoryMask: true,
    outputConfidenceMasks: false,
  });
  try {
    return await ImageSegmenter.createFromOptions(fileset, options("GPU"));
  } catch {
    // Pas de WebGL2 / GPU capricieux : le CPU (WASM) reste largement assez rapide pour une image.
    return await ImageSegmenter.createFromOptions(fileset, options("CPU"));
  }
}

function getSegmenter(): Promise<ImageSegmenter> {
  segmenterPromise ??= createSegmenter().catch((err) => {
    segmenterPromise = null; // permet de réessayer après une coupure réseau
    throw err;
  });
  return segmenterPromise;
}

// Détecteur de visage (~0,2 Mo) : il sert uniquement à protéger le visage quand le masque s'élargit.
let faceDetectorPromise: Promise<FaceDetector | null> | null = null;

async function createFaceDetector(): Promise<FaceDetector> {
  const { FilesetResolver, FaceDetector } = await import("@mediapipe/tasks-vision");
  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
  const options = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath: FACE_MODEL_PATH, delegate },
    runningMode: "IMAGE" as const,
    minDetectionConfidence: 0.5,
  });
  try {
    return await FaceDetector.createFromOptions(fileset, options("GPU"));
  } catch {
    return await FaceDetector.createFromOptions(fileset, options("CPU"));
  }
}

function getFaceDetector(): Promise<FaceDetector | null> {
  faceDetectorPromise ??= createFaceDetector().catch(() => {
    faceDetectorPromise = null;
    return null;
  });
  return faceDetectorPromise;
}

/** À appeler dès qu'une photo est probable (ouverture de la caméra) pour masquer le temps de chargement. */
export function preloadSegmenter(): void {
  getSegmenter().catch(() => {});
  void getFaceDetector();
}

/**
 * Précharge les modèles en arrière-plan, quand le navigateur est inactif, pour que la première photo n'attende pas ~10 Mo de WASM.
 * Sans effet si l'utilisateur a activé l'économiseur de données. Renvoie une fonction d'annulation.
 */
export function preloadSegmenterWhenIdle(): () => void {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return () => {};
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(preloadSegmenter, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  // Safari : pas de requestIdleCallback.
  const id = window.setTimeout(preloadSegmenter, 1500);
  return () => window.clearTimeout(id);
}

interface FaceAnalysis {
  /** Visage principal (le plus grand), élargi du front au menton. Null si rien n'est détecté. */
  face: FaceEllipse | null;
  /** Tous les visages trouvés ; null si le détecteur n'a pas pu s'exécuter. */
  boxes: FaceBox[] | null;
}

async function analyseFaces(source: HTMLCanvasElement): Promise<FaceAnalysis> {
  try {
    const detector = await getFaceDetector();
    if (!detector) return { face: null, boxes: null };
    let best: { originX: number; originY: number; width: number; height: number } | null = null;
    const boxes: FaceBox[] = [];
    for (const d of detector.detect(source).detections) {
      const box = d.boundingBox;
      if (!box) continue;
      boxes.push({ width: box.width, height: box.height });
      if (!best || box.width * box.height > best.width * best.height) best = box;
    }
    if (!best) return { face: null, boxes };
    // La boîte du détecteur va des sourcils au menton : on remonte le centre et on agrandit pour couvrir le front et les oreilles.
    const face = { cx: best.originX + best.width / 2, cy: best.originY + best.height * FACE_CENTER_Y, rx: best.width * FACE_RX, ry: best.height * FACE_RY };
    return { face, boxes };
  } catch {
    return { face: null, boxes: null };
  }
}

/** Luminosité moyenne perçue (0-255) sur une miniature : suffit pour repérer une photo trop sombre. */
function meanLuminance(source: HTMLCanvasElement): number {
  const side = 48;
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return 255; // pas de verdict possible : on ne bloque ni n'avertit à tort
  ctx.drawImage(source, 0, 0, side, side);
  const { data } = ctx.getImageData(0, 0, side, side);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  return sum / (side * side);
}

/**
 * Dilatation carrée (séparable) d'un masque binaire. Un masque un peu plus large que les cheveux
 * donne de meilleurs résultats en inpainting : le modèle raccorde la nouvelle coiffure au lieu de laisser un liseré.
 */
function dilate(src: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  const pass = (input: Uint8Array, horizontal: boolean): Uint8Array => {
    const out = new Uint8Array(input.length);
    const lines = horizontal ? height : width;
    const len = horizontal ? width : height;
    const stride = horizontal ? 1 : width;
    const lineStep = horizontal ? width : 1;
    const prefix = new Uint32Array(len + 1);
    for (let l = 0; l < lines; l++) {
      const base = l * lineStep;
      for (let i = 0; i < len; i++) prefix[i + 1] = prefix[i] + input[base + i * stride];
      for (let i = 0; i < len; i++) {
        const from = Math.max(0, i - radius);
        const to = Math.min(len, i + radius + 1);
        out[base + i * stride] = prefix[to] - prefix[from] > 0 ? 1 : 0;
      }
    }
    return out;
  };
  return pass(pass(src, true), false);
}

/** Lissage d'un masque binaire (moyenne glissante puis seuil à 50 %) : arrondit les angles d'une dilatation carrée. */
function smooth(src: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  const pass = (input: Uint8Array, horizontal: boolean): Uint8Array => {
    const out = new Uint8Array(input.length);
    const lines = horizontal ? height : width;
    const len = horizontal ? width : height;
    const stride = horizontal ? 1 : width;
    const lineStep = horizontal ? width : 1;
    const prefix = new Uint32Array(len + 1);
    for (let l = 0; l < lines; l++) {
      const base = l * lineStep;
      for (let i = 0; i < len; i++) prefix[i + 1] = prefix[i] + input[base + i * stride];
      for (let i = 0; i < len; i++) {
        const from = Math.max(0, i - radius);
        const to = Math.min(len, i + radius + 1);
        // Moyenne sur la fenêtre complète (les bords comptent comme du vide), pour ne pas gonfler le contour à l'écran.
        out[base + i * stride] = prefix[to] - prefix[from] >= radius + 0.5 ? 1 : 0;
      }
    }
    return out;
  };
  return pass(pass(src, true), false);
}

/** Dessine les mèches qui retombent de chaque côté du visage, de la tempe jusqu'à sous le menton et plus bas. */
function drawCurtains(face: FaceEllipse, reach: HairReach, width: number, height: number): Uint8Array {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D indisponible sur cet appareil.");

  const faceW = face.rx * 2;
  const faceH = face.ry * 2;
  const top = face.cy - face.ry * 0.55;
  const bottom = face.cy + face.ry + (reach.drop ?? 0) * faceH;
  const inner = face.rx * 0.8;
  const outer = face.rx * 0.95 + (reach.side ?? 0) * faceW;
  const radius = Math.min((outer - inner) / 2, faceH * 0.2);

  ctx.fillStyle = "#fff";
  for (const dir of [-1, 1]) {
    const x0 = dir < 0 ? face.cx - outer : face.cx + inner;
    const x1 = dir < 0 ? face.cx - inner : face.cx + outer;
    ctx.beginPath();
    ctx.moveTo(x0 + radius, top);
    ctx.arcTo(x1, top, x1, bottom, radius);
    ctx.arcTo(x1, bottom, x0, bottom, radius);
    ctx.arcTo(x0, bottom, x0, top, radius);
    ctx.arcTo(x0, top, x1, top, radius);
    ctx.closePath();
    ctx.fill();
  }

  const { data } = ctx.getImageData(0, 0, width, height);
  const out = new Uint8Array(width * height);
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 3] > 127 ? 1 : 0;
  return out;
}

/** Cheveux actuels + zone ajoutée par la coiffure, sans jamais entamer le visage. */
export function extendHair(hair: Uint8Array, width: number, height: number, face: FaceEllipse, reach: HairReach): Uint8Array {
  const faceW = face.rx * 2;
  const extra = reach.drop || reach.side ? drawCurtains(face, reach, width, height) : new Uint8Array(width * height);
  if (reach.volume) {
    const radius = Math.round(reach.volume * faceW);
    const grown = smooth(dilate(hair, width, height, radius), width, height, Math.round(radius / 2));
    for (let i = 0; i < extra.length; i++) extra[i] |= grown[i];
  }

  const out = hair.slice();
  for (let y = 0; y < height; y++) {
    const dy = (y - face.cy) / face.ry;
    for (let x = 0; x < width; x++) {
      const dx = (x - face.cx) / face.rx;
      if (dx * dx + dy * dy >= 1 && extra[y * width + x]) out[y * width + x] = 1;
    }
  }
  return out;
}

async function maskToBlob(binary: Uint8Array, width: number, height: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D indisponible sur cet appareil.");
  const image = ctx.createImageData(width, height);
  const px = new Uint32Array(image.data.buffer);
  // Little-endian : 0xAABBGGRR. Blanc opaque ou noir opaque.
  for (let i = 0; i < binary.length; i++) px[i] = binary[i] ? 0xffffffff : 0xff000000;
  ctx.putImageData(image, 0, 0);
  return canvasToBlob(canvas, "image/png");
}

/**
 * Masque à envoyer pour une coiffure : celui des cheveux, élargi vers le bas et sur les côtés si la coiffure est plus longue
 * ou plus volumineuse que les cheveux de la photo. Sans visage détecté, on garde le masque des cheveux seuls.
 */
export async function buildStyleMask(mask: HairMask, reach: HairReach | undefined): Promise<Blob> {
  if (!reach || !mask.face) return mask.blob;
  return maskToBlob(extendHair(mask.hair, mask.width, mask.height, mask.face, reach), mask.width, mask.height);
}

/** Cheveux binaires à partir du canal alpha d'un calque de retouche (opaque = cheveux). Seuil à mi-opacité : les bords lissés du pinceau tombent juste. */
export function hairFromAlpha(rgba: Uint8ClampedArray): Uint8Array {
  const hair = new Uint8Array(rgba.length / 4);
  for (let i = 0; i < hair.length; i++) hair[i] = rgba[i * 4 + 3] > 127 ? 1 : 0;
  return hair;
}

/** Masque après retouche manuelle : mêmes dimensions, visage et avertissements, cheveux remplacés. Refuse un masque (quasi) vide. */
export async function editedMask(mask: HairMask, hair: Uint8Array): Promise<HairMask> {
  let pixels = 0;
  for (let i = 0; i < hair.length; i++) pixels += hair[i];
  const coverage = pixels / hair.length;
  if (coverage < MIN_COVERAGE) throw new NoHairError();
  return { ...mask, blob: await maskToBlob(hair, mask.width, mask.height), coverage, hair };
}

/** Segmente les cheveux d'un canvas et renvoie le masque noir & blanc. */
export async function segmentHair(source: HTMLCanvasElement): Promise<HairMask> {
  const segmenter = await getSegmenter();
  const result = segmenter.segment(source);
  try {
    const mask = result.categoryMask;
    if (!mask) throw new Error("Le modèle n'a renvoyé aucun masque.");
    const { width, height } = mask;
    const categories = mask.getAsUint8Array();

    // Copie en binaire : le tableau du modèle pointe vers la mémoire WASM, libérée par result.close().
    const hair = new Uint8Array(width * height);
    let hairPixels = 0;
    for (let i = 0; i < hair.length; i++) {
      if (categories[i] === HAIR_CLASS) {
        hair[i] = 1;
        hairPixels++;
      }
    }

    const coverage = hairPixels / hair.length;
    if (coverage < MIN_COVERAGE) throw new NoHairError();

    const grown = dilate(hair, width, height, Math.max(2, Math.round(width / 170)));

    const { face, boxes } = await analyseFaces(source);
    const issues = assessPhoto({ width: source.width, height: source.height, faces: boxes, meanLuma: meanLuminance(source) });
    return { blob: await maskToBlob(grown, width, height), width, height, coverage, hair: grown, face, issues };
  } finally {
    result.close();
  }
}
