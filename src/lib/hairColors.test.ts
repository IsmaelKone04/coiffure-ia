import { describe, expect, it } from "vitest";
import { buildHairPrompt, DEFAULT_COLOR_ID, getHairColor, HAIR_COLORS } from "./hairColors";

describe("hairColors", () => {
  it("a des identifiants uniques et une couleur par défaut sans prompt", () => {
    const ids = HAIR_COLORS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(getHairColor(DEFAULT_COLOR_ID)?.prompt).toBe("");
    for (const color of HAIR_COLORS.filter((c) => c.id !== DEFAULT_COLOR_ID)) expect(color.prompt).not.toBe("");
  });

  it("laisse le prompt de la coupe intact sans couleur choisie", () => {
    expect(buildHairPrompt("short pixie cut", DEFAULT_COLOR_ID)).toBe("portrait photo of a person with short pixie cut");
    expect(buildHairPrompt("short pixie cut", null)).toBe("portrait photo of a person with short pixie cut");
  });

  it("ajoute la couleur choisie à la fin", () => {
    expect(buildHairPrompt("short pixie cut", "rose")).toBe(
      "portrait photo of a person with short pixie cut, pastel pink dyed hair color",
    );
  });

  it("ignore une couleur inconnue", () => {
    expect(buildHairPrompt("short pixie cut", "inconnue")).toBe("portrait photo of a person with short pixie cut");
  });
});
