import { canvasToBlob, loadWorkCanvas } from "./image";

/** Qualité de départ : le JPEG à 1024 px en pèse ~0,3 Mo. */
const UPLOAD_QUALITY = 0.9;
/** Budget d'envoi (le corps total reste sous la limite Vercel de 4,5 Mo, masque compris). */
const UPLOAD_BUDGET = 1.5 * 1024 * 1024;
/** Budget réduit sur connexion lente ou mode économie de données. */
const UPLOAD_BUDGET_SLOW = 400 * 1024;
const MIN_QUALITY = 0.5;

/** Budget d'octets adapté à la connexion (API Network Information, absente de Safari/Firefox : budget normal). */
export function uploadBudget(): number {
  const c = (typeof navigator !== "undefined" ? (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection : undefined);
  if (c?.saveData || c?.effectiveType === "slow-2g" || c?.effectiveType === "2g" || c?.effectiveType === "3g") return UPLOAD_BUDGET_SLOW;
  return UPLOAD_BUDGET;
}

/** Réduit la qualité par paliers jusqu'à passer sous le budget ; garde le plus petit essai si aucun n'y arrive. */
export async function encodeWithinBudget(
  encode: (quality: number) => Promise<Blob>,
  budget: number,
  start = UPLOAD_QUALITY,
): Promise<Blob> {
  let quality = start;
  let blob = await encode(quality);
  while (blob.size > budget && quality > MIN_QUALITY) {
    quality = Math.max(MIN_QUALITY, quality - 0.1);
    blob = await encode(quality);
  }
  return blob;
}

/** « 45 s », « 12 min », « 2 h » : un délai d'attente lisible à partir de secondes. */
export function formatWait(seconds: number): string {
  if (seconds < 90) return `${Math.max(1, Math.round(seconds))} s`;
  if (seconds < 5400) return `${Math.round(seconds / 60)} min`;
  return `${Math.round(seconds / 3600)} h`;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface GenerateInput {
  photo: File;
  mask: Blob;
  styleId: string;
  /** Couleur choisie ; absente ou « natural » = celle de la coupe. */
  colorId?: string;
  signal?: AbortSignal;
}

/** Envoie photo + masque à l'API serveur (qui détient le token) et renvoie l'image générée. */
export async function generateHairstyle({ photo, mask, styleId, colorId, signal }: GenerateInput): Promise<Blob> {
  // Même canvas de travail que pour le masque (EXIF appliqué, 1024 px max) : les deux images ont des dimensions identiques.
  const canvas = await loadWorkCanvas(photo);
  const image = await encodeWithinBudget((q) => canvasToBlob(canvas, "image/jpeg", q), uploadBudget());

  const body = new FormData();
  body.append("image", image, "photo.jpg");
  body.append("mask", mask, "mask.png");
  body.append("styleId", styleId);
  if (colorId) body.append("colorId", colorId);

  let res: Response;
  try {
    res = await fetch("/api/generate", { method: "POST", body, signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiError("Connexion impossible. Vérifiez votre réseau et réessayez.", 0);
  }

  if (!res.ok) {
    let message = "La génération a échoué. Réessayez.";
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // Corps non JSON (page d'erreur de la plateforme, délai dépassé) : on garde le message générique.
      if (res.status === 504) message = "La génération prend trop de temps. Réessayez.";
      if (res.status === 413) message = "Image trop lourde pour être envoyée.";
    }
    // Quota GPU épuisé ou trop de demandes : dire quand réessayer évite à l'utilisateur de marteler le bouton.
    const retryAfter = Number(res.headers.get("Retry-After"));
    if (res.status === 429 && retryAfter > 0) message += ` (réessayez dans ${formatWait(retryAfter)})`;
    throw new ApiError(message, res.status);
  }

  const blob = await res.blob();
  if (!blob.type.startsWith("image/")) throw new ApiError("Réponse inattendue du serveur.", res.status);
  return blob;
}
