/** Emplacements d'une tenue, de haut en bas. Un modèle d'essayage traite en général une zone à la fois. */
export type GarmentSlot = "chapeau" | "haut" | "bas" | "chaussures";

/** Dessin « à plat » du vêtement, utilisé tant qu'aucune vraie photo n'est fournie dans `photo`. */
export type GarmentShape =
  | "casquette"
  | "bob"
  | "fedora"
  | "tshirt"
  | "chemise"
  | "polo"
  | "hoodie"
  | "jean"
  | "pantalon"
  | "short"
  | "jupe"
  | "baskets"
  | "derbies"
  | "bottines";

export interface GarmentTemplate {
  id: string;
  slot: GarmentSlot;
  label: string;
  shape: GarmentShape;
  /** Couleur de départ. */
  defaultColor: GarmentColor;
  /** Description en anglais, destinée au futur moteur d'IA. */
  prompt: string;
  /** Photo à plat (ex. `/garments/tshirt.jpg`). Quand elle existe, elle remplace le dessin et part vers l'IA. */
  photo?: string;
}

export interface GarmentColor {
  hex: string;
  label: string;
}

/** Image importée par l'utilisateur, déjà redressée et réduite. */
export interface ImportedImage {
  url: string;
  blob: Blob;
}

/** Ce que l'utilisateur a mis dans un emplacement : une pièce du catalogue ou sa propre photo. */
export interface GarmentChoice {
  slot: GarmentSlot;
  templateId: string | null;
  upload: ImportedImage | null;
  /** `null` : garder la couleur d'origine de la photo. */
  color: GarmentColor | null;
}

export type Outfit = Partial<Record<GarmentSlot, GarmentChoice>>;

export type TryOnStatus = "idle" | "generating" | "done" | "error";
