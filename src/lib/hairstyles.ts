import type { HairCategory, Hairstyle } from "@/types/studio";

const QUALITY = "photorealistic, natural hair texture, studio lighting, high detail";

export const HAIRSTYLES: Hairstyle[] = [
  { id: "pixie-blonde", label: "Pixie blonde", category: "femme", prompt: `short platinum blonde pixie cut, ${QUALITY}`, swatch: ["#f5e3b5", "#d9b46a"] },
  { id: "carre-plongeant", label: "Carré plongeant brun", category: "femme", prompt: `sleek dark brown angled bob haircut, ${QUALITY}`, swatch: ["#6b4a36", "#2e1f17"], reach: { side: 0.15, drop: 0.2 } },
  { id: "boucles-naturelles", label: "Boucles naturelles", category: "femme", prompt: `voluminous natural curly hair, defined coils, ${QUALITY}`, swatch: ["#4a3328", "#1c120d"], reach: { volume: 0.2 } },
  { id: "longs-ondules", label: "Longs ondulés cuivrés", category: "femme", prompt: `long wavy copper red hair, ${QUALITY}`, swatch: ["#d9773f", "#8a3b1c"], reach: { side: 0.3, drop: 0.8 } },
  { id: "degrade-americain", label: "Dégradé américain", category: "homme", prompt: `men's low skin fade haircut, short textured top, ${QUALITY}`, swatch: ["#3a3a3a", "#111111"] },
  { id: "buzz-cut", label: "Buzz cut", category: "homme", prompt: `men's buzz cut, very short even hair, ${QUALITY}`, swatch: ["#5a4a3e", "#2a221c"] },
  { id: "pompadour", label: "Pompadour", category: "homme", prompt: `men's classic pompadour, slicked back volume, ${QUALITY}`, swatch: ["#2b2118", "#0d0a07"], reach: { volume: 0.12 } },
  { id: "locks", label: "Dreadlocks (locs)", category: "mixte", prompt: `shoulder length dreadlocks, neat black locs, ${QUALITY}`, swatch: ["#3d2a1e", "#140d08"], reach: { side: 0.25, drop: 0.35 } },
  { id: "mulet-moderne", label: "Mulet moderne", category: "mixte", prompt: `modern textured mullet haircut, ${QUALITY}`, swatch: ["#8b6b4f", "#3e2c1f"], reach: { side: 0.15, drop: 0.3 } },

  // Coiffures populaires en Côte d'Ivoire. Les noms sont ceux utilisés dans les salons d'Abidjan.
  { id: "nappy", label: "Nappy", category: "mixte", prompt: `natural nappy afro hair, short coily 4C texture, rounded shape, ${QUALITY}`, swatch: ["#2a1d15", "#0b0705"], reach: { volume: 0.2 } },
  { id: "taper", label: "Taper", category: "homme", prompt: `men's taper haircut, gradually tapered sides and neckline, sharp edge-up lineup, short coily textured top, ${QUALITY}`, swatch: ["#26201b", "#0a0807"] },
  { id: "tresses-africaines", label: "Tresses africaines", category: "femme", prompt: `long black box braids, neat square parts, African braids hanging over the shoulders to the chest, ${QUALITY}`, swatch: ["#2c1f17", "#0e0906"], reach: { side: 0.35, drop: 0.9 } },
  { id: "nattes-collees", label: "Nattes collées", category: "femme", prompt: `neat cornrows braided flat against the scalp from front to back, straight back, ${QUALITY}`, swatch: ["#33241b", "#100a07"] },
  { id: "rouaga", label: "Rouaga", category: "femme", prompt: `long thin black braids, straight back cornrow braids falling past the shoulders, ${QUALITY}`, swatch: ["#3a281d", "#120b07"], reach: { side: 0.3, drop: 1 } },
  { id: "carre-carre", label: "Carré-carré", category: "femme", prompt: `long thin braids with a grid pattern of square sections across the scalp, ${QUALITY}`, swatch: ["#30231a", "#0f0a07"], reach: { side: 0.3, drop: 0.9 } },
  { id: "marcoussis", label: "Marcoussis", category: "femme", prompt: `center part with cornrow braids going in opposite directions on each side, braided hairstyle, ${QUALITY}`, swatch: ["#38281e", "#130c08"], reach: { side: 0.2, drop: 0.5 } },
  { id: "vanilles", label: "Vanilles", category: "femme", prompt: `two strand twists, medium length twisted hair, defined twists, ${QUALITY}`, swatch: ["#43301f", "#1a110a"], reach: { side: 0.25, drop: 0.3 } },
  { id: "tissage", label: "Tissage", category: "femme", prompt: `long straight sew-in hair weave, silky black hair past the shoulders, center part, ${QUALITY}`, swatch: ["#2d2018", "#0c0806"], reach: { side: 0.4, drop: 1 } },
];

export const CATEGORY_FILTERS: { value: HairCategory | "tous"; label: string }[] = [
  { value: "tous", label: "Tous" },
  { value: "femme", label: "Femme" },
  { value: "homme", label: "Homme" },
  { value: "mixte", label: "Mixte" },
];

export function getHairstyle(id: string | null): Hairstyle | undefined {
  return id ? HAIRSTYLES.find((h) => h.id === id) : undefined;
}
