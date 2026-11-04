import { describe, expect, it } from "vitest";
import { clientIp } from "./clientIp";

const h = (init: Record<string, string>) => new Headers(init);

describe("clientIp", () => {
  it("préfère l'en-tête posé par Vercel à un x-forwarded-for forgeable", () => {
    expect(clientIp(h({ "x-vercel-forwarded-for": "203.0.113.7", "x-forwarded-for": "6.6.6.6, 203.0.113.7" }))).toBe("203.0.113.7");
    expect(clientIp(h({ "x-real-ip": "198.51.100.2", "x-forwarded-for": "6.6.6.6" }))).toBe("198.51.100.2");
  });

  it("retombe sur x-forwarded-for puis sur « local »", () => {
    expect(clientIp(h({ "x-forwarded-for": "192.0.2.1, 10.0.0.1" }))).toBe("192.0.2.1");
    expect(clientIp(h({}))).toBe("local");
  });
  it("utilise cf-connecting-ip (Render) avant un x-forwarded-for forgeable", () => {
    expect(clientIp(h({ "cf-connecting-ip": "198.51.100.4", "x-forwarded-for": "6.6.6.6" }))).toBe("198.51.100.4");
  });
});
