import { describe, expect, it } from "vitest";
import { sniffImage } from "./sniff";

describe("sniffImage", () => {
  it("reconnaît un JPEG et un PNG d'après leurs octets", () => {
    expect(sniffImage(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe("jpeg");
    expect(sniffImage(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("png");
  });

  it("refuse tout le reste, même avec un nom d'image", () => {
    expect(sniffImage(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeNull();
    expect(sniffImage(new TextEncoder().encode("GIF89a"))).toBeNull();
    expect(sniffImage(new Uint8Array())).toBeNull();
    expect(sniffImage(Uint8Array.from([0xff, 0xd8]))).toBeNull(); // tronqué
  });
});
