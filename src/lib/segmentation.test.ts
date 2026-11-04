import { describe, expect, it } from "vitest";
import { extendHair, hairFromAlpha } from "./segmentation";

describe("hairFromAlpha", () => {
  it("lit l'opacité : au-delà de la moitié = cheveux", () => {
    const rgba = new Uint8ClampedArray([255, 0, 0, 255, 255, 0, 0, 128, 255, 0, 0, 127, 0, 0, 0, 0]);
    expect(Array.from(hairFromAlpha(rgba))).toEqual([1, 1, 0, 0]);
  });
});

const W = 200;
const H = 200;
const face = { cx: 100, cy: 110, rx: 30, ry: 40 };

function maskWithHairAbove(): Uint8Array {
  // Quelques cheveux au-dessus de la tête.
  const hair = new Uint8Array(W * H);
  for (let y = 50; y < 75; y++) for (let x = 80; x < 120; x++) hair[y * W + x] = 1;
  return hair;
}

describe("extendHair", () => {
  it("agrandit la zone des cheveux avec le volume, sans jamais entamer le visage", () => {
    const hair = maskWithHairAbove();
    const out = extendHair(hair, W, H, face, { volume: 0.2 });
    const count = (a: Uint8Array) => a.reduce((n, v) => n + v, 0);
    expect(count(out)).toBeGreaterThan(count(hair));

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const dx = (x - face.cx) / face.rx;
        const dy = (y - face.cy) / face.ry;
        if (dx * dx + dy * dy < 1) expect(out[y * W + x], `visage touché en ${x},${y}`).toBe(hair[y * W + x]);
      }
    }
  });

  it("conserve tous les cheveux d'origine", () => {
    const hair = maskWithHairAbove();
    const out = extendHair(hair, W, H, face, { volume: 0.1 });
    for (let i = 0; i < hair.length; i++) if (hair[i]) expect(out[i]).toBe(1);
  });
});
