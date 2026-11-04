export type HairCategory = "femme" | "homme" | "mixte";

/**
 * Zone à repeindre en plus des cheveux actuels, pour les coiffures plus longues ou plus volumineuses
 * que ceux de la photo. Les valeurs sont relatives au visage détecté, donc valables quelle que soit la photo.
 */
export interface HairReach {
  /** Largeur ajoutée de chaque côté du visage, en fraction de la largeur du visage. */
  side?: number;
  /** Longueur ajoutée sous le menton, en fraction de la hauteur du visage. */
  drop?: number;
  /** Volume autour de la tête (afro), en fraction de la largeur du visage. */
  volume?: number;
}

export interface Hairstyle {
  id: string;
  label: string;
  category: HairCategory;
  /** Prompt envoyé au modèle d'inpainting (anglais = meilleurs résultats). */
  prompt: string;
  /** Dégradé [from, to] affiché sur la vignette. */
  swatch: [string, string];
  /** Absent = la coupe tient dans la zone des cheveux actuels. */
  reach?: HairReach;
}

export type StudioStatus = "idle" | "segmenting" | "ready" | "generating" | "done" | "error";
