import { describe, expect, it } from "vitest";
import { coverRect, gridLayout, jpegToPdf } from "./collage";

describe("coverRect", () => {
  it("recadre au centre une image plus large que la cellule", () => {
    const r = coverRect(2000, 1000, 100, 100);
    expect(r).toEqual({ sx: 500, sy: 0, sw: 1000, sh: 1000 });
  });
  it("recadre une image plus haute, sans déformer", () => {
    const r = coverRect(1000, 2000, 300, 200);
    expect(r.sw / r.sh).toBeCloseTo(300 / 200);
    expect(r.sx).toBe(0);
  });
});

describe("gridLayout", () => {
  it("garde 2 colonnes jusqu'à 4 vignettes, puis 3", () => {
    expect(gridLayout(1)).toEqual({ cols: 1, rows: 1 });
    expect(gridLayout(2)).toEqual({ cols: 2, rows: 1 });
    expect(gridLayout(4)).toEqual({ cols: 2, rows: 2 });
    expect(gridLayout(5)).toEqual({ cols: 3, rows: 2 });
    expect(gridLayout(9)).toEqual({ cols: 3, rows: 3 });
  });
});

describe("jpegToPdf", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
  const pdf = jpegToPdf(jpeg, 1000, 800);
  const text = new TextDecoder("latin1").decode(pdf);

  it("produit un PDF avec en-tête, image et fin de fichier", () => {
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("/Filter /DCTDecode");
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
  });
  it("renseigne des offsets xref qui pointent bien sur chaque objet", () => {
    const start = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(start, start + 4)).toBe("xref");
    const entries = [...text.slice(start).matchAll(/(\d{10}) 00000 n /g)].map((m) => Number(m[1]));
    expect(entries).toHaveLength(5);
    entries.forEach((offset, i) => expect(text.slice(offset, offset + 7)).toBe(`${i + 1} 0 obj`));
  });
});
