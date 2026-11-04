/**
 * Couleurs de cheveux proposées en plus de la coupe. `natural` ne touche pas au prompt : la couleur vient
 * alors de la coiffure choisie (ex. « Pixie blonde »). Les autres s'ajoutent à la fin du prompt.
 */
export interface HairColor {
  id: string;
  label: string;
  /** Pastille affichée dans la palette. */
  hex: string;
  /** Fragment de prompt (anglais). Vide pour « natural ». */
  prompt: string;
}

export const DEFAULT_COLOR_ID = "natural";

export const HAIR_COLORS: readonly HairColor[] = [
  { id: DEFAULT_COLOR_ID, label: "Selon la coupe", hex: "#8a7f75", prompt: "" },
  { id: "noir", label: "Noir", hex: "#141110", prompt: "jet black hair color" },
  { id: "brun", label: "Brun", hex: "#4a3123", prompt: "dark brown hair color" },
  { id: "chatain", label: "Châtain", hex: "#7a5236", prompt: "chestnut light brown hair color" },
  { id: "blond", label: "Blond", hex: "#d9b46a", prompt: "golden blonde hair color" },
  { id: "platine", label: "Platine", hex: "#ece3d0", prompt: "platinum white-blonde hair color" },
  { id: "cuivre", label: "Cuivré", hex: "#c8622f", prompt: "copper red hair color" },
  { id: "bordeaux", label: "Bordeaux", hex: "#6e1f3a", prompt: "deep burgundy wine red hair color" },
  { id: "gris", label: "Gris argenté", hex: "#a7a9ad", prompt: "silver grey hair color" },
  { id: "bleu", label: "Bleu", hex: "#2f5fd0", prompt: "vivid blue dyed hair color" },
  { id: "rose", label: "Rose", hex: "#e66fa8", prompt: "pastel pink dyed hair color" },
  { id: "violet", label: "Violet", hex: "#7b45c9", prompt: "purple violet dyed hair color" },
];

export function getHairColor(id: string | null | undefined): HairColor | undefined {
  return HAIR_COLORS.find((c) => c.id === id);
}

/** Prompt complet envoyé au modèle : la coupe, puis la couleur choisie si elle remplace celle de la coupe. */
export function buildHairPrompt(stylePrompt: string, colorId: string | null | undefined): string {
  const color = getHairColor(colorId);
  const base = `portrait photo of a person with ${stylePrompt}`;
  return color?.prompt ? `${base}, ${color.prompt}` : base;
}
