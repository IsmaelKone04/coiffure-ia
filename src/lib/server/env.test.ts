import { describe, expect, it } from "vitest";
import { envProblems } from "./env";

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
});
