/** Côté max de l'image de travail : assez fin pour la segmentation, léger pour un mobile et le futur envoi à l'API. */
export const WORK_MAX_SIDE = 1024;

const IMAGE_EXTENSION = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;

/**
 * Vrai si le fichier est une image. Certains navigateurs Android donnent un type MIME vide pour un fichier de la galerie :
 * on se fie alors à l'extension, et le décodage tranche ensuite (une fausse image est refusée avec un message clair).
 */
export function isImageFile(file: { type: string; name: string }): boolean {
  return file.type ? file.type.startsWith("image/") : IMAGE_EXTENSION.test(file.name);
}

async function decode(blob: Blob): Promise<ImageBitmap> {
  try {
    // "from-image" applique l'orientation EXIF : sans cela, un selfie pris en portrait arrive couché sur certains navigateurs.
    return await createImageBitmap(blob, { imageOrientation: "from-image" });
  } catch {
    // Anciens Safari : options non supportées. On retente sans, avant de conclure que le format est illisible (HEIC...).
    try {
      return await createImageBitmap(blob);
    } catch {
      throw new Error("Impossible de lire cette image. Essayez une photo JPEG ou PNG.");
    }
  }
}

/** Décode une photo et la redimensionne (ratio conservé) sur un canvas de travail. */
export async function loadWorkCanvas(blob: Blob, maxSide = WORK_MAX_SIDE): Promise<HTMLCanvasElement> {
  const bitmap = await decode(blob);
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D indisponible sur cet appareil.");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    // Libère tout de suite la mémoire pixel du bitmap (plusieurs Mo pour une photo de téléphone).
    bitmap.close();
  }
}

/** `canvas.toBlob` en version promesse ; null (mémoire saturée, canvas vide) devient une vraie erreur. */
export function canvasToBlob(canvas: HTMLCanvasElement, type = "image/png", quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Export de l'image impossible (mémoire insuffisante ?)."))),
      type,
      quality,
    );
  });
}
