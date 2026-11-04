import "server-only";
import sharp, { type Sharp } from "sharp";
import { GenerationError } from "./errors";

/** Le Space SDXL travaille sur un carré de 1024 px : toute autre taille est étirée en sortie. */
const MODEL_SIDE = 1024;
const MAX_INPUT_SIDE = 2048;

export interface PreparedInputs {
  /** Photo d'origine (JPEG du client) et ses dimensions. */
  original: Buffer;
  width: number;
  height: number;
  /** Masque noir & blanc redimensionné aux dimensions d'origine (1 canal). */
  maskGrey: Buffer;
  /** Photo mise au carré 1024 (JPEG) et calque alpha (PNG) à envoyer au modèle. */
  modelImage: Buffer;
  modelLayer: Buffer;
  /** Partie de la photo d'origine envoyée au modèle (la tête, agrandie ; ou toute la photo si la coiffure en occupe l'essentiel). */
  view: Region;
  /** Position de cette partie dans le carré 1024 : sert à la retrouver dans la sortie du modèle. */
  crop: Region;
}

interface Region {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Exporte un pipeline en niveaux de gris, 1 octet par pixel. Sans `toColourspace("b-w")`, sharp rend parfois
 * 3 canaux (ex. après un `blur`) : relu comme 1 canal, le tampon serait décalé et strié. On vérifie donc la forme.
 */
async function greyRaw(pipeline: Sharp, width: number, height: number): Promise<Buffer> {
  const { data, info } = await pipeline.toColourspace("b-w").raw().toBuffer({ resolveWithObject: true });
  if (info.channels !== 1 || info.width !== width || info.height !== height) {
    throw new Error(`Masque inattendu : ${info.width}x${info.height}, ${info.channels} canaux.`);
  }
  return data;
}

async function decode(input: Buffer, label: string) {
  try {
    const image = sharp(input, { limitInputPixels: MAX_INPUT_SIDE * MAX_INPUT_SIDE });
    const { width, height } = await image.metadata();
    if (!width || !height) throw new Error("dimensions");
    if (Math.max(width, height) > MAX_INPUT_SIDE) throw new Error("trop grande");
    return { width, height };
  } catch {
    throw new GenerationError(`${label} illisible ou trop grande.`, 400);
  }
}

/**
 * Le modèle travaille sur 1024 px : sur un portrait en pied, la tête n'en occupe que 150 et les tresses, les locks ou
 * le grain d'un afro sortent en bouillie. On lui envoie donc un carré centré sur la zone à repeindre (marge pour le contexte :
 * visage, épaules), agrandi à 1024. Si la zone remplit déjà la photo, on garde la photo entière.
 */
const VIEW_MARGIN = 1.5;
const VIEW_MIN_SHARE = 0.4;

function chooseView(maskGrey: Buffer, width: number, height: number): Region {
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (maskGrey[y * width + x] > 127) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  const whole = { left: 0, top: 0, width, height };
  if (x1 < 0) return whole;

  const limit = Math.min(width, height);
  const spanW = x1 - x0 + 1;
  const spanH = y1 - y0 + 1;
  if (Math.max(spanW, spanH) > limit) return whole;

  const size = Math.round(Math.min(limit, Math.max(Math.max(spanW, spanH) * VIEW_MARGIN, limit * VIEW_MIN_SHARE)));
  const left = Math.min(Math.max(0, Math.round((x0 + x1) / 2 - size / 2)), width - size);
  const top = Math.min(Math.max(0, Math.round((y0 + y1) / 2 - size / 2)), height - size);
  return { left, top, width: size, height: size };
}

export async function prepareInputs(image: Buffer, mask: Buffer): Promise<PreparedInputs> {
  const [img, msk] = await Promise.all([decode(image, "Image"), decode(mask, "Masque")]);
  if (img.width !== msk.width || img.height !== msk.height) {
    throw new GenerationError("L'image et le masque n'ont pas les mêmes dimensions.", 400);
  }
  const { width, height } = img;

  // `removeAlpha` d'abord : un PNG de canvas est RGBA, et `greyscale()` conserverait l'alpha.
  const maskGrey = await greyRaw(sharp(mask).removeAlpha().greyscale(), width, height);
  const view = chooseView(maskGrey, width, height);

  // Partie choisie de la photo, à l'échelle du modèle, puis centrée sur un carré (bords en miroir, pas de déformation).
  const scale = MODEL_SIDE / Math.max(view.width, view.height);
  const sw = Math.max(1, Math.round(view.width * scale));
  const sh = Math.max(1, Math.round(view.height * scale));
  const left = Math.floor((MODEL_SIDE - sw) / 2);
  const top = Math.floor((MODEL_SIDE - sh) / 2);
  const pad = { left, top, right: MODEL_SIDE - sw - left, bottom: MODEL_SIDE - sh - top };

  // Deux passes : sharp ne retient qu'un seul resize par pipeline, et applique l'extraction avant lui.
  const viewImage = await sharp(image).extract(view).toBuffer();
  const modelImage = await sharp(viewImage)
    .resize(sw, sh)
    .extend({ ...pad, extendWith: "mirror" })
    .jpeg({ quality: 95 })
    .toBuffer();

  const viewMask = await greyRaw(sharp(maskGrey, { raw: { width, height, channels: 1 } }).extract(view), view.width, view.height);
  const squareMask = await greyRaw(
    sharp(viewMask, { raw: { width: view.width, height: view.height, channels: 1 } })
      .resize(sw, sh)
      .extend({ ...pad, background: { r: 0, g: 0, b: 0 } }),
    MODEL_SIDE,
    MODEL_SIDE,
  );

  // Le Space lit le masque dans le canal ALPHA du calque (et non dans sa luminosité).
  const modelLayer = await sharp(Buffer.alloc(MODEL_SIDE * MODEL_SIDE * 3, 255), {
    raw: { width: MODEL_SIDE, height: MODEL_SIDE, channels: 3 },
  })
    .joinChannel(squareMask, { raw: { width: MODEL_SIDE, height: MODEL_SIDE, channels: 1 } })
    .png()
    .toBuffer();

  return {
    original: image,
    width,
    height,
    maskGrey,
    modelImage,
    modelLayer,
    view,
    crop: { left, top, width: sw, height: sh },
  };
}

/**
 * Recolle la sortie du modèle sur la photo d'origine, uniquement dans la zone des cheveux.
 * Le modèle repasse toute l'image dans son VAE (le visage s'altère légèrement) : on ne garde de lui que les cheveux.
 */
export async function compositeResult(prep: PreparedInputs, generated: Buffer): Promise<Buffer> {
  const { width, height, view, crop } = prep;

  // Deux passes : sharp ne retient qu'un seul resize par pipeline (le second écraserait le premier).
  const modelSquare = await sharp(generated).resize(MODEL_SIDE, MODEL_SIDE, { fit: "fill" }).extract(crop).toBuffer();
  const hair = await sharp(modelSquare).resize(view.width, view.height, { fit: "fill" }).removeAlpha().raw().toBuffer();

  // Bord adouci : la coupe se fond dans la photo sans liseré visible. Flou calculé sur toute la photo, puis découpé.
  const blurred = await greyRaw(
    sharp(prep.maskGrey, { raw: { width, height, channels: 1 } }).blur(Math.max(1, width / 220)),
    width,
    height,
  );
  const feather = await greyRaw(sharp(blurred, { raw: { width, height, channels: 1 } }).extract(view), view.width, view.height);

  const hairWithAlpha = await sharp(hair, { raw: { width: view.width, height: view.height, channels: 3 } })
    .joinChannel(feather, { raw: { width: view.width, height: view.height, channels: 1 } })
    .png()
    .toBuffer();

  return sharp(prep.original)
    .removeAlpha()
    .composite([{ input: hairWithAlpha, left: view.left, top: view.top, blend: "over" }])
    .jpeg({ quality: 92 })
    .toBuffer();
}
