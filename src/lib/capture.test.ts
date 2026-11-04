import { describe, expect, it } from "vitest";
import { captureSize, coverCrop } from "./capture";

describe("coverCrop", () => {
  it("garde la vidéo entière quand la boîte a le même ratio", () => {
    expect(coverCrop(960, 1280, 390, 520)).toEqual({ sx: 0, sy: 0, sw: 960, sh: 1280 });
  });

  it("vidéo paysage dans une boîte portrait 3:4 : coupe les côtés, centré, plein hauteur", () => {
    const c = coverCrop(1280, 720, 390, 520);
    expect(c.sh).toBe(720);
    expect(c.sw).toBeCloseTo(720 * 0.75);
    expect(c.sx).toBeCloseTo((1280 - c.sw) / 2);
    expect(c.sy).toBe(0);
  });

  it("vidéo portrait dans une boîte en bande large : coupe le haut et le bas (le cas de la capture en bande)", () => {
    const c = coverCrop(720, 1280, 358, 143);
    expect(c.sw).toBe(720);
    expect(c.sh).toBeCloseTo(720 / (358 / 143));
    expect(c.sy).toBeCloseTo((1280 - c.sh) / 2);
  });

  it("le recadrage a toujours le ratio de la boîte et reste dans l'image", () => {
    const videos: [number, number][] = [[1280, 720], [720, 1280], [1920, 1080], [640, 480], [480, 640], [1000, 1000]];
    const boxes: [number, number][] = [[390, 520], [360, 480], [293, 390], [486, 648], [285, 380], [358, 143], [800, 800]];
    for (const [vw, vh] of videos) {
      for (const [bw, bh] of boxes) {
        const c = coverCrop(vw, vh, bw, bh);
        expect(c.sw / c.sh).toBeCloseTo(bw / bh, 6);
        expect(c.sx).toBeGreaterThanOrEqual(-1e-9);
        expect(c.sy).toBeGreaterThanOrEqual(-1e-9);
        expect(c.sx + c.sw).toBeLessThanOrEqual(vw + 1e-9);
        expect(c.sy + c.sh).toBeLessThanOrEqual(vh + 1e-9);
      }
    }
  });

  it("boîte ou vidéo invalide (0 px) : image entière, jamais de zone vide ni NaN", () => {
    expect(coverCrop(1280, 720, 0, 0)).toEqual({ sx: 0, sy: 0, sw: 1280, sh: 720 });
    expect(coverCrop(1280, 720, 390, 0)).toEqual({ sx: 0, sy: 0, sw: 1280, sh: 720 });
    expect(coverCrop(0, 0, 390, 520)).toEqual({ sx: 0, sy: 0, sw: 0, sh: 0 });
    expect(coverCrop(1280, 720, NaN, 520)).toEqual({ sx: 0, sy: 0, sw: 1280, sh: 720 });
  });
});

describe("captureSize", () => {
  it("plafonne le grand côté en gardant le ratio", () => {
    expect(captureSize(2000, 1500, 1280)).toEqual({ width: 1280, height: 960 });
    expect(captureSize(1500, 2000, 1280)).toEqual({ width: 960, height: 1280 });
  });
  it("ne réagrandit jamais", () => {
    expect(captureSize(600, 800, 1280)).toEqual({ width: 600, height: 800 });
  });
  it("ne descend jamais à 0 px", () => {
    expect(captureSize(0.2, 0.2, 1280)).toEqual({ width: 1, height: 1 });
  });
});
