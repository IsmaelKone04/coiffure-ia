import { describe, expect, it } from "vitest";
import { getHairstyle, HAIRSTYLES } from "./hairstyles";

describe("catalogue des coiffures", () => {
  it("a des identifiants uniques", () => {
    const ids = HAIRSTYLES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("donne à chaque coupe un libellé, un prompt et une vignette", () => {
    for (const style of HAIRSTYLES) {
      expect(style.label.trim(), style.id).not.toBe("");
      expect(style.prompt.trim(), style.id).not.toBe("");
      expect(style.swatch, style.id).toHaveLength(2);
    }
  });

  it("retrouve une coupe par son identifiant", () => {
    expect(getHairstyle(HAIRSTYLES[0].id)).toBe(HAIRSTYLES[0]);
    expect(getHairstyle("nope")).toBeUndefined();
    expect(getHairstyle(null)).toBeUndefined();
  });
});
