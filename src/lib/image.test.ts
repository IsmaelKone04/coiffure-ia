import { describe, expect, it } from "vitest";
import { isImageFile } from "./image";

describe("isImageFile", () => {
  it("accepte un type image/*", () => {
    expect(isImageFile({ type: "image/jpeg", name: "x.jpg" })).toBe(true);
    expect(isImageFile({ type: "image/heic", name: "IMG_0001.HEIC" })).toBe(true);
  });
  it("refuse un autre type annoncé, même avec une extension d'image", () => {
    expect(isImageFile({ type: "application/pdf", name: "scan.jpg" })).toBe(false);
    expect(isImageFile({ type: "text/html", name: "x.png" })).toBe(false);
  });
  it("type vide (galerie Android) : on se fie à l'extension", () => {
    expect(isImageFile({ type: "", name: "IMG_2024.JPG" })).toBe(true);
    expect(isImageFile({ type: "", name: "photo.webp" })).toBe(true);
    expect(isImageFile({ type: "", name: "notes.txt" })).toBe(false);
    expect(isImageFile({ type: "", name: "sans-extension" })).toBe(false);
  });
});
