import type { GarmentColor, GarmentSlot, GarmentTemplate } from "@/types/tryon";

export const SLOTS: { value: GarmentSlot; label: string; hint: string }[] = [
  { value: "chapeau", label: "Chapeau", hint: "Casquette, bob, fedora…" },
  { value: "haut", label: "Haut", hint: "T-shirt, chemise, polo…" },
  { value: "bas", label: "Bas", hint: "Jean, pantalon, short…" },
  { value: "chaussures", label: "Chaussures", hint: "Baskets, derbies, bottines…" },
];

export const COLORS: GarmentColor[] = [
  { hex: "#141414", label: "Noir" },
  { hex: "#f5f3ef", label: "Blanc" },
  { hex: "#8c8c8c", label: "Gris" },
  { hex: "#d6c1a0", label: "Beige" },
  { hex: "#6b4a2f", label: "Marron" },
  { hex: "#1f2f5c", label: "Bleu marine" },
  { hex: "#5b93d3", label: "Bleu ciel" },
  { hex: "#2f6b4f", label: "Vert" },
  { hex: "#b3261e", label: "Rouge" },
  { hex: "#e0a526", label: "Jaune moutarde" },
  { hex: "#e68aa6", label: "Rose" },
  { hex: "#7a4fa3", label: "Violet" },
];

const color = (label: string): GarmentColor => COLORS.find((c) => c.label === label) ?? COLORS[0];

/**
 * Catalogue de départ. Les vignettes sont des dessins : pour un rendu réel, déposez de vraies photos « à plat »
 * dans `public/garments/` et renseignez `photo` (voir GarmentTemplate).
 */
export const GARMENTS: GarmentTemplate[] = [
  { id: "casquette", slot: "chapeau", label: "Casquette", shape: "casquette", defaultColor: color("Noir"), prompt: "a baseball cap" },
  { id: "bob", slot: "chapeau", label: "Bob", shape: "bob", defaultColor: color("Beige"), prompt: "a bucket hat" },
  { id: "fedora", slot: "chapeau", label: "Fedora", shape: "fedora", defaultColor: color("Marron"), prompt: "a fedora hat" },

  { id: "tshirt", slot: "haut", label: "T-shirt", shape: "tshirt", defaultColor: color("Blanc"), prompt: "a plain crew-neck t-shirt" },
  { id: "chemise", slot: "haut", label: "Chemise", shape: "chemise", defaultColor: color("Bleu ciel"), prompt: "a long-sleeve button-up shirt" },
  { id: "polo", slot: "haut", label: "Polo", shape: "polo", defaultColor: color("Bleu marine"), prompt: "a short-sleeve polo shirt" },
  { id: "hoodie", slot: "haut", label: "Sweat à capuche", shape: "hoodie", defaultColor: color("Gris"), prompt: "a hooded sweatshirt" },

  { id: "jean", slot: "bas", label: "Jean", shape: "jean", defaultColor: color("Bleu marine"), prompt: "straight-leg denim jeans" },
  { id: "pantalon", slot: "bas", label: "Pantalon", shape: "pantalon", defaultColor: color("Beige"), prompt: "tailored chino trousers" },
  { id: "short", slot: "bas", label: "Short", shape: "short", defaultColor: color("Vert"), prompt: "casual shorts" },
  { id: "jupe", slot: "bas", label: "Jupe", shape: "jupe", defaultColor: color("Noir"), prompt: "a pleated midi skirt" },

  { id: "baskets", slot: "chaussures", label: "Baskets", shape: "baskets", defaultColor: color("Blanc"), prompt: "low-top sneakers" },
  { id: "derbies", slot: "chaussures", label: "Derbies", shape: "derbies", defaultColor: color("Marron"), prompt: "leather derby shoes" },
  { id: "bottines", slot: "chaussures", label: "Bottines", shape: "bottines", defaultColor: color("Noir"), prompt: "ankle boots" },
];

export function getGarment(id: string | null): GarmentTemplate | undefined {
  return id ? GARMENTS.find((g) => g.id === id) : undefined;
}

export function garmentsFor(slot: GarmentSlot): GarmentTemplate[] {
  return GARMENTS.filter((g) => g.slot === slot);
}
