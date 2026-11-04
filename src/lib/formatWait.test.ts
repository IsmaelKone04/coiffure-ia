import { describe, expect, it } from "vitest";
import { formatWait } from "./generate";

describe("formatWait", () => {
  it("choisit l'unité lisible", () => {
    expect(formatWait(0)).toBe("1 s");
    expect(formatWait(45)).toBe("45 s");
    expect(formatWait(600)).toBe("10 min");
    expect(formatWait(3600)).toBe("60 min");
    expect(formatWait(7200)).toBe("2 h");
  });
});
