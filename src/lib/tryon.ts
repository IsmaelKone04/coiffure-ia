import type { GarmentSlot } from "@/types/tryon";

/**
 * Interrupteur de la fonctionnalité d'essayage de vêtements, mise en pause (priorité aux coiffures).
 * `false` : lien masqué, page `/essayage` et route `/api/tryon` introuvables, aucun quota GPU consommé.
 * Tout le code reste en place : repasser à `true` suffit à la réactiver.
 */
export const TRYON_ENABLED = false;

/** `false` : la page affiche qu'aucun moteur n'est branché. */
export const TRYON_ENGINE_CONNECTED = true;

/**
 * Emplacements que le moteur actuel (Space IDM-VTON) sait habiller : son masque automatique ne couvre que le haut
 * du corps. Les autres restent visibles dans l'interface, marqués « bientôt ». Partagé avec la route serveur.
 */
export const TRYON_SLOTS: readonly GarmentSlot[] = ["haut"];

export function isTryOnSlot(slot: GarmentSlot): boolean {
  return TRYON_SLOTS.includes(slot);
}

export interface TryOnGarment {
  slot: GarmentSlot;
  /** Identifiant du catalogue, d'où le serveur tire la description (jamais de texte libre venu du client). */
  templateId: string | null;
  /** Photo du vêtement à plat, déjà à la bonne couleur. */
  image: Blob;
}

export interface TryOnRequest {
  /** Photo de la personne, JPEG réduit à 1024 px. */
  person: Blob;
  garment: TryOnGarment;
  signal?: AbortSignal;
}

/** Au-delà, le serveur a abandonné (50 s) : inutile d'attendre plus longtemps. */
const CLIENT_TIMEOUT_MS = 65_000;

/** Envoie la photo et le vêtement à `/api/tryon` (le token Hugging Face reste sur le serveur) et renvoie l'image habillée. */
export async function requestTryOn({ person, garment, signal }: TryOnRequest): Promise<Blob> {
  const form = new FormData();
  form.set("person", new File([person], "person.jpg", { type: "image/jpeg" }));
  form.set("garment", new File([garment.image], "garment.jpg", { type: "image/jpeg" }));
  form.set("slot", garment.slot);
  if (garment.templateId) form.set("templateId", garment.templateId);

  let res: Response;
  try {
    res = await fetch("/api/tryon", {
      method: "POST",
      body: form,
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(CLIENT_TIMEOUT_MS)]) : AbortSignal.timeout(CLIENT_TIMEOUT_MS),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    if (err instanceof DOMException && err.name === "TimeoutError") {
      throw new Error("L'essayage prend trop de temps. Réessayez dans un instant.");
    }
    throw new Error("Connexion impossible. Vérifiez votre réseau et réessayez.");
  }

  if (!res.ok) {
    const body: unknown = await res.json().catch(() => null);
    const message = body && typeof body === "object" && "error" in body ? String((body as { error: unknown }).error) : "";
    throw new Error(message || "L'essayage a échoué. Réessayez.");
  }
  return res.blob();
}
