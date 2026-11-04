import "server-only";
import sharp from "sharp";
import { GenerationError } from "./errors";

/** Le Space d'essayage étire toute image en 768×1024 (3:4) : on cadre nous-mêmes pour ne rien déformer. */
const MODEL_W = 768;
const MODEL_H = 1024;
const MAX_INPUT_SIDE = 2048;

export interface PreparedTryOn {
  /** Personne et vêtement en 768×1024 (JPEG). */
  person: Buffer;
  garment: Buffer;
  /** Zone de la photo dans le cadre 768×1024 : sert à la retrouver dans la sortie du modèle. */
  crop: { left: number; top: number; width: number; height: number };
}

async function checked(input: Buffer, label: string) {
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

export async function prepareTryOn(person: Buffer, garment: Buffer): Promise<PreparedTryOn> {
  const [p] = await Promise.all([checked(person, "La photo"), checked(garment, "Le vêtement")]);

  // Personne : à l'échelle du cadre, puis centrée. Les marges recopient le bord de la photo (fond uni en général).
  const scale = Math.min(MODEL_W / p.width, MODEL_H / p.height);
  const w = Math.max(1, Math.min(MODEL_W, Math.round(p.width * scale)));
  const h = Math.max(1, Math.min(MODEL_H, Math.round(p.height * scale)));
  const left = Math.floor((MODEL_W - w) / 2);
  const top = Math.floor((MODEL_H - h) / 2);

  const personModel = await sharp(person)
    .removeAlpha()
    .resize(w, h)
    .extend({ left, top, right: MODEL_W - w - left, bottom: MODEL_H - h - top, extendWith: "copy" })
    .jpeg({ quality: 95 })
    .toBuffer();

  // Vêtement : posé entier sur fond blanc, comme une photo de catalogue. `flatten` d'abord : un PNG détouré ne doit pas virer au noir.
  const garmentModel = await sharp(garment)
    .flatten({ background: "#ffffff" })
    .resize(MODEL_W, MODEL_H, { fit: "contain", background: "#ffffff" })
    .jpeg({ quality: 95 })
    .toBuffer();

  return { person: personModel, garment: garmentModel, crop: { left, top, width: w, height: h } };
}

/** Retire les marges ajoutées et exporte en JPEG, aux proportions de la photo d'origine. */
export async function finishTryOn(prep: PreparedTryOn, generated: Buffer): Promise<Buffer> {
  // Deux passes : sharp ne retient qu'un seul resize par pipeline.
  const frame = await sharp(generated).resize(MODEL_W, MODEL_H, { fit: "fill" }).toBuffer();
  return sharp(frame).extract(prep.crop).removeAlpha().jpeg({ quality: 92 }).toBuffer();
}
