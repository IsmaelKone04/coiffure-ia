import { afterEach, describe, expect, it, vi } from "vitest";
import { newId } from "./id";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("newId", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("renvoie un UUID v4", () => {
    expect(newId()).toMatch(UUID);
  });
  it("fonctionne sans crypto.randomUUID (page en http sur le réseau local)", () => {
    vi.stubGlobal("crypto", { getRandomValues: (a: Uint8Array) => a.fill(7) });
    expect(newId()).toMatch(UUID);
  });
  it("fonctionne même sans aucun crypto", () => {
    vi.stubGlobal("crypto", undefined);
    expect(newId()).toMatch(UUID);
    expect(newId()).not.toBe(newId());
  });
});
