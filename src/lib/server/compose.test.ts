import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { compositeResult, prepareInputs } from "./compose";
import { GenerationError } from "./errors";

const W = 640;
const H = 480;

async function photo(color: { r: number; g: number; b: number }) {
  return sharp({ create: { width: W, height: H, channels: 3, background: color } }).jpeg().toBuffer();
}

/** Masque noir et blanc : un rectangle blanc dans la moitié haute. */
async function mask(width = W, height = H) {
  const raw = Buffer.alloc(width * height * 3, 0);
  for (let y = 40; y < 160; y++) {
    for (let x = 200; x < 440; x++) raw.fill(255, (y * width + x) * 3, (y * width + x) * 3 + 3);
  }
  return sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

describe("prepareInputs", () => {
  it("prépare un carré 1024 pour le modèle et garde les dimensions d'origine", async () => {
    const prep = await prepareInputs(await photo({ r: 120, g: 90, b: 70 }), await mask());
    expect(prep.width).toBe(W);
    expect(prep.height).toBe(H);
    expect(await sharp(prep.modelImage).metadata()).toMatchObject({ width: 1024, height: 1024 });
    expect(await sharp(prep.modelLayer).metadata()).toMatchObject({ width: 1024, height: 1024, channels: 4 });
  });

  it("refuse un masque aux dimensions différentes de la photo", async () => {
    const promise = prepareInputs(await photo({ r: 0, g: 0, b: 0 }), await mask(320, 240));
    await expect(promise).rejects.toBeInstanceOf(GenerationError);
  });

  it("refuse un fichier qui n'est pas une image", async () => {
    await expect(prepareInputs(Buffer.from("pas une image"), await mask())).rejects.toBeInstanceOf(GenerationError);
  });
});

describe("compositeResult", () => {
  it("ne remplace que la zone du masque et laisse le reste de la photo intact", async () => {
    const original = await photo({ r: 200, g: 200, b: 200 });
    const prep = await prepareInputs(original, await mask());
    // Sortie « du modèle » : un carré rouge uni.
    const generated = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: { r: 255, g: 0, b: 0 } } })
      .png()
      .toBuffer();

    const out = await sharp(await compositeResult(prep, generated)).raw().toBuffer({ resolveWithObject: true });
    expect(out.info).toMatchObject({ width: W, height: H });
    const px = (x: number, y: number) => {
      const start = (y * W + x) * out.info.channels;
      return Array.from(out.data.subarray(start, start + 3));
    };

    const inside = px(320, 100);
    expect(inside[0]).toBeGreaterThan(200); // rouge
    expect(inside[1]).toBeLessThan(60);

    const outside = px(20, 400);
    for (const channel of outside) expect(Math.abs(channel - 200)).toBeLessThan(6); // gris d'origine (tolérance JPEG)
  });
});
