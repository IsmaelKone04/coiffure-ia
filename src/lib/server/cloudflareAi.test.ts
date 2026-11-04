import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CLOUDFLARE_MODEL, cloudflareInpaint, mapCloudflareError, prepareCloudflareInputs, secondsUntilMidnightUtc } from "./cloudflareAi";
import { GenerationError } from "./errors";
import type { InpaintInput } from "./fallback";

const config = { accountId: "acc123", apiToken: "cf-secret-token" };

async function makeInput(): Promise<InpaintInput> {
  const image = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: "#996655" } }).jpeg().toBuffer();
  // Calque RGBA : blanc partout, alpha = masque (disque central opaque, le reste transparent).
  const alpha = Buffer.alloc(1024 * 1024);
  for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) alpha[y * 1024 + x] = Math.hypot(x - 512, y - 512) < 200 ? 255 : 0;
  const layer = await sharp(Buffer.alloc(1024 * 1024 * 3, 255), { raw: { width: 1024, height: 1024, channels: 3 } })
    .joinChannel(alpha, { raw: { width: 1024, height: 1024, channels: 1 } })
    .png()
    .toBuffer();
  return { image, layer, prompt: "afro hair", negativePrompt: "bald", timeoutMs: 30_000 };
}

afterEach(() => vi.unstubAllGlobals());

describe("prepareCloudflareInputs", () => {
  it("rend la photo et le masque en 512 px, le masque strictement noir et blanc (blanc = à repeindre)", async () => {
    const { image, mask } = await prepareCloudflareInputs(await makeInput());

    const img = await sharp(image).metadata();
    expect([img.width, img.height, img.format]).toEqual([512, 512, "png"]);

    // Le fichier lui-même est en niveaux de gris (1 canal) ; `toColourspace` à la relecture évite que sharp le ré-étende en RGB.
    const meta = await sharp(mask).metadata();
    expect([meta.width, meta.height, meta.channels, meta.space]).toEqual([512, 512, 1, "b-w"]);
    const { data } = await sharp(mask).toColourspace("b-w").raw().toBuffer({ resolveWithObject: true });
    expect(new Set(data)).toEqual(new Set([0, 255]));
    expect(data[256 * 512 + 256]).toBe(255); // centre : zone masquée
    expect(data[10 * 512 + 10]).toBe(0); // coin : hors masque
  });
});

describe("cloudflareInpaint", () => {
  it("envoie photo et masque en tableaux d'octets avec la clé en Bearer, et renvoie l'image reçue", async () => {
    const png = await sharp({ create: { width: 512, height: 512, channels: 3, background: "#123456" } }).png().toBuffer();
    const fetchMock = vi.fn(async () => new Response(new Uint8Array(png), { status: 200, headers: { "content-type": "image/png" } }));
    vi.stubGlobal("fetch", fetchMock);

    const out = await cloudflareInpaint(config, await makeInput());
    expect(out.equals(png)).toBe(true);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://api.cloudflare.com/client/v4/accounts/acc123/ai/run/${CLOUDFLARE_MODEL}`);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer cf-secret-token");

    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({ prompt: "afro hair", negative_prompt: "bald", height: 512, width: 512 });
    // Les tableaux sont les octets de vrais PNG (signature 0x89 'PNG').
    expect(body.image.slice(0, 4)).toEqual([0x89, 0x50, 0x4e, 0x47]);
    expect(body.mask.slice(0, 4)).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });

  it("accepte aussi une enveloppe JSON avec l'image en base64", async () => {
    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#fff" } }).png().toBuffer();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ success: true, result: { image: png.toString("base64") } })),
    );
    expect((await cloudflareInpaint(config, await makeInput())).equals(png)).toBe(true);
  });

  it("transforme une réponse sans image en erreur 502", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ success: true, result: {} })),
    );
    await expect(cloudflareInpaint(config, await makeInput())).rejects.toMatchObject({ status: 502 });
  });

  it("traduit un quota épuisé en 429 avec un délai", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response('{"errors":[{"message":"you have used up your daily free allocation of 10,000 neurons"}]}', { status: 429 })),
    );
    const err = await cloudflareInpaint(config, await makeInput()).catch((e) => e);
    expect(err).toBeInstanceOf(GenerationError);
    expect(err).toMatchObject({ status: 429 });
    expect(err.retryAfterSeconds).toBeGreaterThanOrEqual(60);
  });

  it("traduit un délai dépassé en 504, sans fuite de la clé dans le message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new DOMException("timeout", "TimeoutError");
      }),
    );
    const err = await cloudflareInpaint(config, await makeInput()).catch((e) => e);
    expect(err).toMatchObject({ status: 504 });
    expect(err.message).not.toContain("cf-secret-token");
  });
});

describe("mapCloudflareError", () => {
  it("quota : par le statut 429 ou par le texte", () => {
    expect(mapCloudflareError(429, "").status).toBe(429);
    expect(mapCloudflareError(400, "daily free allocation exceeded").status).toBe(429);
  });
  it("clé refusée : 502 explicite, jamais un quota", () => {
    expect(mapCloudflareError(401, "neurons").status).toBe(502);
    expect(mapCloudflareError(403, "").message).toMatch(/CLOUDFLARE_API_TOKEN/);
  });
  it("autre échec : 502 générique", () => {
    expect(mapCloudflareError(500, "oops")).toMatchObject({ status: 502, message: expect.stringMatching(/Réessayez/) });
  });
});

describe("secondsUntilMidnightUtc", () => {
  it("compte jusqu'à minuit UTC", () => {
    expect(secondsUntilMidnightUtc(new Date("2026-11-04T23:00:00Z"))).toBe(3600);
    expect(secondsUntilMidnightUtc(new Date("2026-11-04T00:00:00Z"))).toBe(86_400);
  });
  it("ne descend jamais sous une minute", () => {
    expect(secondsUntilMidnightUtc(new Date("2026-11-04T23:59:59Z"))).toBe(60);
  });
});
