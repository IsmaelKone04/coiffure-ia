import { NextRequest } from "next/server";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { POST } from "./route";

beforeAll(() => {
  process.env.HF_API_TOKEN = "hf_testtoken123";
});

const jpeg = () => sharp({ create: { width: 64, height: 64, channels: 3, background: "#888" } }).jpeg().toBuffer();
const png = () => sharp({ create: { width: 64, height: 64, channels: 3, background: "#000" } }).png().toBuffer();

interface Parts {
  image?: Buffer | string;
  mask?: Buffer | string;
  styleId?: string;
  colorId?: string;
}

function request(parts: Parts, headers: Record<string, string> = {}) {
  const form = new FormData();
  if (parts.image) form.append("image", new Blob([new Uint8Array(Buffer.from(parts.image))], { type: "image/jpeg" }), "photo.jpg");
  if (parts.mask) form.append("mask", new Blob([new Uint8Array(Buffer.from(parts.mask))], { type: "image/png" }), "mask.png");
  if (parts.styleId) form.append("styleId", parts.styleId);
  if (parts.colorId !== undefined) form.append("colorId", parts.colorId);
  return new NextRequest("http://localhost/api/generate", { method: "POST", body: form, headers });
}

describe("POST /api/generate (validations avant tout appel à l'IA)", () => {
  it("refuse une autre origine", async () => {
    const res = await POST(request({}, { origin: "https://evil.example", host: "localhost" }));
    expect(res.status).toBe(403);
  });

  it("refuse une requête incomplète", async () => {
    expect((await POST(request({ styleId: "pixie-blonde" }))).status).toBe(400);
  });

  it("refuse une coiffure inconnue", async () => {
    const res = await POST(request({ image: await jpeg(), mask: await png(), styleId: "inconnue" }));
    expect(res.status).toBe(400);
  });

  it("refuse une couleur inconnue", async () => {
    const res = await POST(request({ image: await jpeg(), mask: await png(), styleId: "pixie-blonde", colorId: "fluo" }));
    expect(res.status).toBe(400);
  });

  it("refuse un fichier qui n'est pas une image, même annoncé comme JPEG", async () => {
    const res = await POST(request({ image: "<html>pas une image</html>", mask: await png(), styleId: "pixie-blonde" }));
    expect(res.status).toBe(415);
  });

  it("refuse un masque qui n'est pas un PNG", async () => {
    const res = await POST(request({ image: await jpeg(), mask: await jpeg(), styleId: "pixie-blonde" }));
    expect(res.status).toBe(415);
  });
});
