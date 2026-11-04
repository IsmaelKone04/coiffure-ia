import { describe, expect, it } from "vitest";
import { assessPhoto } from "./photoQuality";

const base = { width: 1000, height: 1000, meanLuma: 120 };

describe("assessPhoto", () => {
  it("ne signale rien pour une bonne photo", () => {
    expect(assessPhoto({ ...base, faces: [{ width: 400, height: 450 }] })).toEqual([]);
  });

  it("signale l'absence de visage", () => {
    expect(assessPhoto({ ...base, faces: [] }).map((i) => i.code)).toEqual(["no-face"]);
  });

  it("ne dit rien des visages si le détecteur n'a pas pu tourner", () => {
    expect(assessPhoto({ ...base, faces: null })).toEqual([]);
  });

  it("signale plusieurs visages et un visage trop petit", () => {
    const codes = assessPhoto({ ...base, faces: [{ width: 80, height: 90 }, { width: 60, height: 70 }] }).map((i) => i.code);
    expect(codes).toEqual(["many-faces", "small-face"]);
  });

  it("juge la taille du visage par rapport au petit côté de l'image", () => {
    const portrait = { width: 600, height: 1200, meanLuma: 120 };
    expect(assessPhoto({ ...portrait, faces: [{ width: 120, height: 140 }] })).toEqual([]);
  });

  it("signale une photo sombre", () => {
    expect(assessPhoto({ ...base, meanLuma: 30, faces: [{ width: 400, height: 450 }] }).map((i) => i.code)).toEqual(["dark"]);
  });
});
