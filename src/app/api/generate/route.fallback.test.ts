import { NextRequest } from "next/server";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GenerationError } from "@/lib/server/errors";
import { resetSidelined, type InpaintProvider } from "@/lib/server/fallback";

// Faux moteurs : on teste le câblage de la route (relais, journal, en-têtes), pas une vraie IA.
const hf = vi.fn<InpaintProvider["inpaint"]>();
const cloudflare = vi.fn<InpaintProvider["inpaint"]>();
vi.mock("@/lib/server/engines", () => ({
  buildProviders: () => [
    { id: "hf", inpaint: hf },
    { id: "cloudflare", inpaint: cloudflare },
  ],
}));

import { POST } from "./route";

const jpeg = () => sharp({ create: { width: 64, height: 64, channels: 3, background: "#888" } }).jpeg().toBuffer();
const png = () => sharp({ create: { width: 64, height: 64, channels: 3, background: "#000" } }).png().toBuffer();
const generated = () => sharp({ create: { width: 1024, height: 1024, channels: 3, background: "#321" } }).png().toBuffer();

async function request() {
  const form = new FormData();
  form.append("image", new Blob([new Uint8Array(await jpeg())], { type: "image/jpeg" }), "photo.jpg");
  form.append("mask", new Blob([new Uint8Array(await png())], { type: "image/png" }), "mask.png");
  form.append("styleId", "pixie-blonde");
  return new NextRequest("http://localhost/api/generate", { method: "POST", body: form });
}

const quota = () => new GenerationError("quota", 429, 3600);

beforeEach(() => {
  resetSidelined();
  hf.mockReset();
  cloudflare.mockReset();
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

function loggedEvents() {
  return vi.mocked(console.log).mock.calls.map(([line]) => JSON.parse(String(line)) as Record<string, unknown>);
}

describe("POST /api/generate : relais entre moteurs", () => {
  it("quota du premier moteur épuisé : le second répond, et le journal dit lequel", async () => {
    hf.mockRejectedValue(quota());
    cloudflare.mockResolvedValue(await generated());

    const res = await POST(await request());
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/jpeg");
    expect(loggedEvents().find((e) => e.event === "generate.ok")).toMatchObject({ provider: "cloudflare", status: 200 });
  });

  it("les demandes suivantes ne retentent pas le moteur en quota", async () => {
    hf.mockRejectedValue(quota());
    cloudflare.mockResolvedValue(await generated());

    await POST(await request());
    await POST(await request());
    expect(hf).toHaveBeenCalledTimes(1);
    expect(cloudflare).toHaveBeenCalledTimes(2);
  });

  it("tous les moteurs en quota : 429 avec Retry-After, sans fuite de détail technique", async () => {
    hf.mockRejectedValue(quota());
    cloudflare.mockRejectedValue(new GenerationError("quota cf", 429, 1200));

    const res = await POST(await request());
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("1200");
    expect(((await res.json()) as { error: string }).error).toMatch(/quota/);
  });

  it("premier moteur disponible : le second n'est pas appelé", async () => {
    hf.mockResolvedValue(await generated());
    const res = await POST(await request());
    expect(res.status).toBe(200);
    expect(cloudflare).not.toHaveBeenCalled();
    expect(loggedEvents().find((e) => e.event === "generate.ok")).toMatchObject({ provider: "hf" });
  });
});
