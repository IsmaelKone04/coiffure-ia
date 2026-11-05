import { describe, expect, it } from "vitest";
import { buildProviders } from "./engines";

const ids = (env: Record<string, string>) => buildProviders(env).map((p) => p.id);

describe("buildProviders", () => {
  it("Hugging Face seul par défaut", () => {
    expect(ids({ HF_API_TOKEN: "hf_abc" })).toEqual(["hf"]);
  });

  it("ajoute Cloudflare en secours quand ses deux identifiants sont présents", () => {
    expect(ids({ HF_API_TOKEN: "hf_abc", CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef0123456789abcdef", CLOUDFLARE_API_TOKEN: "t" })).toEqual(["hf", "cloudflare"]);
  });

  it("ignore un Cloudflare incomplet", () => {
    expect(ids({ HF_API_TOKEN: "hf_abc", CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef0123456789abcdef" })).toEqual(["hf"]);
  });

  it("chaque jeton Hugging Face supplémentaire est un moteur de relais, dans l'ordre", () => {
    expect(ids({ HF_API_TOKEN: "hf_a", HF_API_TOKEN_3: "hf_c", HF_API_TOKEN_2: "hf_b" })).toEqual(["hf", "hf-2", "hf-3"]);
  });

  it("saute un jeton mal formé", () => {
    expect(ids({ HF_API_TOKEN: "hf_a", HF_API_TOKEN_2: '"hf_b"' })).toEqual(["hf"]);
  });

  it("GENERATION_PROVIDERS fixe l'ordre, et permet de tester un moteur seul", () => {
    const env = { HF_API_TOKEN: "hf_a", CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef0123456789abcdef", CLOUDFLARE_API_TOKEN: "t" };
    expect(ids({ ...env, GENERATION_PROVIDERS: "cloudflare,hf" })).toEqual(["cloudflare", "hf"]);
    expect(ids({ ...env, GENERATION_PROVIDERS: "cloudflare" })).toEqual(["cloudflare"]);
    expect(ids({ ...env, GENERATION_PROVIDERS: " HF " })).toEqual(["hf"]);
  });

  it("Cloudflare sans Hugging Face fonctionne (et rien du tout donne une liste vide)", () => {
    expect(ids({ CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef0123456789abcdef", CLOUDFLARE_API_TOKEN: "t" })).toEqual(["cloudflare"]);
    expect(ids({})).toEqual([]);
  });
});
