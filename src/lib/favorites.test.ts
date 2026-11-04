import { describe, expect, it } from "vitest";
import { toggleId } from "./favorites";

describe("toggleId", () => {
  it("ajoute puis retire un identifiant sans modifier la liste d'origine", () => {
    const base = ["a"];
    const added = toggleId(base, "b");
    expect(added).toEqual(["a", "b"]);
    expect(toggleId(added, "a")).toEqual(["b"]);
    expect(base).toEqual(["a"]);
  });
});
