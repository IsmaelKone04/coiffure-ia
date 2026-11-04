export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Portion de la vidéo que `object-cover` montre dans une boîte `boxWidth × boxHeight` : la photo prise est exactement
 * ce qui est vu à l'écran. Boîte invalide (0 px, avant mise en page) : on garde l'image entière plutôt que de produire un canvas vide.
 */
export function coverCrop(videoWidth: number, videoHeight: number, boxWidth: number, boxHeight: number): CropRect {
  const whole = { sx: 0, sy: 0, sw: videoWidth, sh: videoHeight };
  if (!(videoWidth > 0 && videoHeight > 0 && boxWidth > 0 && boxHeight > 0)) return whole;

  const boxRatio = boxWidth / boxHeight;
  let sw = videoWidth;
  let sh = videoHeight;
  if (videoWidth / videoHeight > boxRatio) sw = videoHeight * boxRatio;
  else sh = videoWidth / boxRatio;
  return { sx: (videoWidth - sw) / 2, sy: (videoHeight - sh) / 2, sw, sh };
}

/** Dimensions de la capture : on garde le ratio et on plafonne le grand côté (inutile de conserver le 4K d'un capteur de téléphone). */
export function captureSize(sw: number, sh: number, maxSide: number): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  return { width: Math.max(1, Math.round(sw * scale)), height: Math.max(1, Math.round(sh * scale)) };
}
