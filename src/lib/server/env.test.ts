import { describe, expect, it } from "vitest";
import { cloudflareConfig, envProblems, hfSteps } from "./env";

describe("hfSteps", () => {
  it("vaut 20 par défaut et quand la valeur n'est pas un nombre", () => {
    expect(hfSteps({})).toBe(20);
    expect(hfSteps({ HF_STEPS: "beaucoup" })).toBe(20);
    expect(hfSteps({ HF_STEPS: "" })).toBe(20);
  });
  it("accepte une valeur valide et borne les extrêmes", () => {
    expect(hfSteps({ HF_STEPS: "14" })).toBe(14);
    expect(hfSteps({ HF_STEPS: " 16 " })).toBe(16);
    expect(hfSteps({ HF_STEPS: "2" })).toBe(8);
    expect(hfSteps({ HF_STEPS: "500" })).toBe(30);
  });
});

describe("envProblems", () => {
  it("accepte une configuration minimale correcte", () => {
    expect(envProblems({ HF_API_TOKEN: "hf_abc123" })).toEqual([]);
  });
  it("signale un token absent ou mal collé", () => {
    expect(envProblems({})).toHaveLength(1);
    expect(envProblems({ HF_API_TOKEN: '"hf_abc"' })[0]).toMatch(/invalide/);
  });
  it("signale un Space mal formé et Upstash incomplet", () => {
    const p = envProblems({ HF_API_TOKEN: "hf_a", HF_SPACE_ID: "pasunspace", UPSTASH_REDIS_REST_URL: "https://x" });
    expect(p).toHaveLength(2);
  });
  it("refuse un secret exposé via NEXT_PUBLIC_", () => {
    expect(envProblems({ HF_API_TOKEN: "hf_a", NEXT_PUBLIC_HF_TOKEN: "x" })).toHaveLength(1);
  });
  it("accepte Cloudflare comme seul moteur, et signale le manque de tout moteur", () => {
    expect(envProblems({ CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef0123456789abcdef", CLOUDFLARE_API_TOKEN: "t" })).toEqual([]);
    expect(envProblems({})[0]).toMatch(/Aucun moteur/);
  });
  it("signale un Cloudflare à moitié configuré", () => {
    const p = envProblems({ HF_API_TOKEN: "hf_a", CLOUDFLARE_API_TOKEN: "t" });
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/Cloudflare/);
  });
  it("signale un jeton de relais mal collé et un moteur inconnu dans GENERATION_PROVIDERS", () => {
    expect(envProblems({ HF_API_TOKEN: "hf_a", HF_API_TOKEN_2: "pas-un-token" })[0]).toMatch(/HF_API_TOKEN_2 invalide/);
    expect(envProblems({ HF_API_TOKEN: "hf_a", GENERATION_PROVIDERS: "hf,openai" })[0]).toMatch(/openai/);
  });
  it("signale GENERATION_PROVIDERS qui exclut tous les moteurs configurés", () => {
    expect(envProblems({ HF_API_TOKEN: "hf_a", GENERATION_PROVIDERS: "cloudflare" })[0]).toMatch(/Aucun moteur/);
  });
  it("refuse un identifiant de compte Cloudflare mal formé (jeton collé à sa place) sans le laisser servir", () => {
    const bad = { HF_API_TOKEN: "hf_a", CLOUDFLARE_ACCOUNT_ID: "cfut_abc", CLOUDFLARE_API_TOKEN: "t" };
    expect(envProblems(bad)[0]).toMatch(/CLOUDFLARE_ACCOUNT_ID invalide/);
    expect(cloudflareConfig(bad)).toBeNull();
  });
});
