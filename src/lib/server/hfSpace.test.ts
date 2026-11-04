import { describe, expect, it } from "vitest";
import { GenerationError } from "./errors";
import { isRetryable, mapError, spaceUrl } from "./hfSpace";

describe("spaceUrl", () => {
  it("construit l'adresse publique d'un Space", () => {
    expect(spaceUrl("diffusers/stable-diffusion-xl-inpainting")).toBe("https://diffusers-stable-diffusion-xl-inpainting.hf.space");
    expect(spaceUrl("yisol/IDM-VTON")).toBe("https://yisol-idm-vton.hf.space");
  });
});

describe("mapError", () => {
  const map = (message: string) => mapError(new Error(message), "owner/space", "test");

  it("traduit un quota épuisé en 429 avec délai", () => {
    const err = map("You have exceeded your GPU quota");
    expect(err).toBeInstanceOf(GenerationError);
    expect(err.status).toBe(429);
    expect(err.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("distingue un token non reconnu d'un quota", () => {
    const err = map("Authenticate with a Hugging Face token to continue (quota exceeded)");
    expect(err.status).toBe(502);
    expect(err.message).toContain("HF_API_TOKEN");
  });

  it("traduit un Space endormi en 503", () => {
    expect(map("Space is sleeping").status).toBe(503);
  });

  it("renvoie une erreur générique pour le reste, sans fuite du texte technique", () => {
    const err = map("TypeError: secret internal detail");
    expect(err.status).toBe(502);
    expect(err.message).not.toContain("secret");
  });

  it("laisse passer une GenerationError déjà formatée", () => {
    const original = new GenerationError("déjà prêt", 504);
    expect(mapError(original, "owner/space", "test")).toBe(original);
  });
});

describe("isRetryable", () => {
  it("rejoue un Space indisponible ou un échec technique, jamais un quota, un token ni un délai dépassé", () => {
    expect(isRetryable(new GenerationError("x", 503))).toBe(true);
    expect(isRetryable(new GenerationError("La génération a échoué côté IA. Réessayez.", 502))).toBe(true);
    expect(isRetryable(new GenerationError("quota", 429))).toBe(false);
    expect(isRetryable(new GenerationError("Le token Hugging Face n'est pas reconnu.", 502))).toBe(false);
    expect(isRetryable(new GenerationError("trop long", 504))).toBe(false);
    expect(isRetryable(new Error("autre"))).toBe(false);
  });
});
