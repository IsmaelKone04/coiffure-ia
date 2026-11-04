import { beforeEach, describe, expect, it, vi } from "vitest";
import { GenerationError } from "./errors";
import { inpaintWithFallback, resetSidelined, type InpaintInput, type InpaintProvider } from "./fallback";

const input: InpaintInput = {
  image: Buffer.from("img"),
  layer: Buffer.from("layer"),
  prompt: "p",
  negativePrompt: "n",
  timeoutMs: 50_000,
};

const ok = (id: string, data = id): InpaintProvider => ({ id, inpaint: vi.fn(async () => Buffer.from(data)) });
const failing = (id: string, error: unknown): InpaintProvider => ({
  id,
  inpaint: vi.fn(async () => {
    throw error;
  }),
});
const quota = (seconds = 3600) => new GenerationError("quota HF", 429, seconds);

beforeEach(() => resetSidelined());

describe("inpaintWithFallback", () => {
  it("renvoie le premier moteur quand il répond", async () => {
    const [a, b] = [ok("hf"), ok("cloudflare")];
    const res = await inpaintWithFallback([a, b], input);
    expect(res.provider).toBe("hf");
    expect(res.image.toString()).toBe("hf");
    expect(b.inpaint).not.toHaveBeenCalled();
  });

  it("passe au moteur suivant quand le quota du premier est épuisé", async () => {
    const [a, b] = [failing("hf", quota()), ok("cloudflare")];
    const res = await inpaintWithFallback([a, b], input);
    expect(res.provider).toBe("cloudflare");
    expect(a.inpaint).toHaveBeenCalledTimes(1);
  });

  it("laisse de côté un moteur en quota : les demandes suivantes ne l'attendent plus", async () => {
    const [a, b] = [failing("hf", quota()), ok("cloudflare")];
    await inpaintWithFallback([a, b], input);
    await inpaintWithFallback([a, b], input);
    await inpaintWithFallback([a, b], input);
    expect(a.inpaint).toHaveBeenCalledTimes(1);
    expect(b.inpaint).toHaveBeenCalledTimes(3);
  });

  it("réessaie le moteur une fois son délai écoulé", async () => {
    let t = 1_000_000;
    const clock = () => t;
    const a: InpaintProvider = {
      id: "hf",
      inpaint: vi.fn().mockRejectedValueOnce(quota(60)).mockResolvedValueOnce(Buffer.from("hf-revenu")),
    };
    const b = ok("cloudflare");
    expect((await inpaintWithFallback([a, b], input, clock)).provider).toBe("cloudflare");
    t += 30_000;
    expect((await inpaintWithFallback([a, b], input, clock)).provider).toBe("cloudflare");
    expect(a.inpaint).toHaveBeenCalledTimes(1);
    t += 31_000;
    expect((await inpaintWithFallback([a, b], input, clock)).provider).toBe("hf");
    expect(a.inpaint).toHaveBeenCalledTimes(2);
  });

  it("ne met pas de côté une panne passagère (502) : le prochain essai retente ce moteur", async () => {
    const [a, b] = [failing("hf", new GenerationError("échec", 502)), ok("cloudflare")];
    await inpaintWithFallback([a, b], input);
    await inpaintWithFallback([a, b], input);
    expect(a.inpaint).toHaveBeenCalledTimes(2);
  });

  it("met de côté un Space indisponible (503) pour le délai conseillé", async () => {
    const [a, b] = [failing("hf", new GenerationError("démarre", 503, 60)), ok("cloudflare")];
    await inpaintWithFallback([a, b], input);
    await inpaintWithFallback([a, b], input);
    expect(a.inpaint).toHaveBeenCalledTimes(1);
  });

  it("traite une erreur inattendue comme une panne et passe au suivant", async () => {
    const res = await inpaintWithFallback([failing("hf", new Error("boom")), ok("cloudflare")], input);
    expect(res.provider).toBe("cloudflare");
  });

  it("renvoie telle quelle une erreur d'entrée invalide, sans relais", async () => {
    const b = ok("cloudflare");
    await expect(inpaintWithFallback([failing("hf", new GenerationError("image illisible", 400)), b], input)).rejects.toMatchObject({
      status: 400,
    });
    expect(b.inpaint).not.toHaveBeenCalled();
  });

  it("tous en quota : 429 avec le plus court délai et un message unique", async () => {
    const providers = [failing("hf", quota(7200)), failing("cloudflare", quota(1800))];
    await expect(inpaintWithFallback(providers, input)).rejects.toMatchObject({
      status: 429,
      retryAfterSeconds: 1800,
      message: expect.stringMatching(/moteurs IA/),
    });
  });

  it("un seul moteur en quota : garde son message d'origine", async () => {
    await expect(inpaintWithFallback([failing("hf", quota())], input)).rejects.toMatchObject({ status: 429, message: "quota HF" });
  });

  it("tous déjà mis de côté : répond tout de suite 429 avec le délai restant", async () => {
    const providers = [failing("hf", quota(600)), failing("cloudflare", quota(300))];
    await expect(inpaintWithFallback(providers, input)).rejects.toBeInstanceOf(GenerationError);
    for (const p of providers) vi.mocked(p.inpaint).mockClear();

    const err = await inpaintWithFallback(providers, input).catch((e) => e);
    expect(err).toMatchObject({ status: 429 });
    expect(err.retryAfterSeconds).toBeLessThanOrEqual(300);
    for (const p of providers) expect(p.inpaint).not.toHaveBeenCalled();
  });

  it("quota d'un côté, panne de l'autre : renvoie la panne du moteur appelé (un nouvel essai a une chance)", async () => {
    const providers = [failing("hf", quota()), failing("cloudflare", new GenerationError("échec cf", 502))];
    await expect(inpaintWithFallback(providers, input)).rejects.toMatchObject({ status: 502, message: "échec cf" });
  });

  it("Space en panne mis de côté, secours en échec : l'erreur reste une panne, pas un quota", async () => {
    const hf = failing("hf", new GenerationError("démarre", 503, 60));
    await inpaintWithFallback([hf, ok("cloudflare")], input);
    const err = await inpaintWithFallback([hf, failing("cloudflare", new GenerationError("échec cf", 502))], input).catch((e) => e);
    expect(err).toMatchObject({ status: 502 });
  });

  it("n'appelle pas un moteur de plus quand il ne reste plus assez de temps", async () => {
    let t = 0;
    const slow: InpaintProvider = {
      id: "hf",
      inpaint: vi.fn(async () => {
        t += 45_000;
        throw new GenerationError("échec", 502);
      }),
    };
    const b = ok("cloudflare");
    await expect(inpaintWithFallback([slow, b], input, () => t)).rejects.toMatchObject({ status: 502 });
    expect(b.inpaint).not.toHaveBeenCalled();
  });

  it("donne au moteur de relais le temps restant, pas le budget entier", async () => {
    let t = 0;
    const first: InpaintProvider = {
      id: "hf",
      inpaint: async () => {
        t += 20_000;
        throw quota();
      },
    };
    const second = ok("cloudflare");
    await inpaintWithFallback([first, second], input, () => t);
    expect(vi.mocked(second.inpaint).mock.calls[0][0].timeoutMs).toBe(30_000);
  });

  it("sans aucun moteur : 503", async () => {
    await expect(inpaintWithFallback([], input)).rejects.toMatchObject({ status: 503 });
  });
});
