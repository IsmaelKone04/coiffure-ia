/** Contrôle de la photo avant l'envoi à l'IA : on prévient l'utilisateur plutôt que de dépenser du quota sur un mauvais cliché. */

export type PhotoIssueCode = "no-face" | "many-faces" | "small-face" | "dark";

export interface PhotoIssue {
  code: PhotoIssueCode;
  message: string;
}

export interface FaceBox {
  width: number;
  height: number;
}

export interface PhotoStats {
  width: number;
  height: number;
  /** Visages trouvés ; `null` si le détecteur n'a pas pu s'exécuter (aucun verdict sur les visages). */
  faces: FaceBox[] | null;
  /** Luminosité moyenne perçue, de 0 (noir) à 255 (blanc). */
  meanLuma: number;
}

/** Sous cette part de la largeur de l'image, le visage est trop petit pour que les cheveux soient bien rendus. */
export const MIN_FACE_WIDTH_SHARE = 0.14;
/** Sous cette luminosité moyenne, la photo est trop sombre pour une segmentation fiable. */
export const MIN_MEAN_LUMA = 55;

export function assessPhoto({ width, height, faces, meanLuma }: PhotoStats): PhotoIssue[] {
  const issues: PhotoIssue[] = [];

  if (faces) {
    if (faces.length === 0) {
      issues.push({
        code: "no-face",
        message: "Aucun visage détecté. Prenez une photo de face, visage bien visible.",
      });
    } else {
      if (faces.length > 1) {
        issues.push({
          code: "many-faces",
          message: "Plusieurs visages détectés : la coupe pourrait aussi s'appliquer aux autres personnes. Préférez une photo seule.",
        });
      }
      const largest = Math.max(...faces.map((f) => f.width));
      if (largest / Math.min(width, height) < MIN_FACE_WIDTH_SHARE) {
        issues.push({
          code: "small-face",
          message: "Le visage est petit sur la photo. Rapprochez-vous pour un meilleur résultat.",
        });
      }
    }
  }

  if (meanLuma < MIN_MEAN_LUMA) {
    issues.push({ code: "dark", message: "La photo est sombre. Une meilleure lumière donnera un meilleur résultat." });
  }

  return issues;
}
