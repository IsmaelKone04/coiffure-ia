import { afterEach, describe, expect, it, vi } from "vitest";
import { checkRateLimit, checkRateLimitMemory, rateLimits } from "./rateLimit";

describe("rateLimits", () => {
  it("vaut 8 requêtes par 10 minutes par défaut, et ignore les valeurs invalides", () => {
    expect(rateLimits({})).toEqual({ max: 8, windowSeconds: 600 });
    expect(rateLimits({ RATE_LIMIT_MAX: "abc", RATE_LIMIT_WINDOW_SECONDS: "0" })).toEqual({ max: 8, windowSeconds: 600 });
    expect(rateLimits({ RATE_LIMIT_MAX: "-3" })).toEqual({ max: 8, windowSeconds: 600 });
  });
  it("accepte un plafond journalier plus strict", () => {
    expect(rateLimits({ RATE_LIMIT_MAX: "4", RATE_LIMIT_WINDOW_SECONDS: "86400" })).toEqual({ max: 4, windowSeconds: 86400 });
  });
});

describe("checkRateLimitMemory avec plafond configuré", () => {
  afterEach(() => {
    delete process.env.RATE_LIMIT_MAX;
    delete process.env.RATE_LIMIT_WINDOW_SECONDS;
  });
  it("bloque dès la 3e requête et indique le délai en heures", () => {
    process.env.RATE_LIMIT_MAX = "2";
    process.env.RATE_LIMIT_WINDOW_SECONDS = "86400";
    const t0 = 5_000_000;
    expect(checkRateLimitMemory("ip-cfg", t0)).toBe(0);
    expect(checkRateLimitMemory("ip-cfg", t0 + 1)).toBe(0);
    const wait = checkRateLimitMemory("ip-cfg", t0 + 2);
    expect(wait).toBeGreaterThan(3600);
    expect(wait).toBeLessThanOrEqual(86400);
  });
});

describe("checkRateLimitMemory", () => {
  it("laisse passer 8 requêtes puis bloque la 9e avec un délai d'attente", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 8; i++) expect(checkRateLimitMemory("ip-a", t0 + i)).toBe(0);
    const wait = checkRateLimitMemory("ip-a", t0 + 10);
    expect(wait).toBeGreaterThan(0);
    expect(wait).toBeLessThanOrEqual(600);
  });

  it("ne mélange pas les adresses", () => {
    const t0 = 2_000_000;
    for (let i = 0; i < 8; i++) checkRateLimitMemory("ip-b", t0);
    expect(checkRateLimitMemory("ip-b", t0)).toBeGreaterThan(0);
    expect(checkRateLimitMemory("ip-c", t0)).toBe(0);
  });

  it("libère la fenêtre après 10 minutes", () => {
    const t0 = 3_000_000;
    for (let i = 0; i < 8; i++) checkRateLimitMemory("ip-d", t0);
    expect(checkRateLimitMemory("ip-d", t0 + 1000)).toBeGreaterThan(0);
    expect(checkRateLimitMemory("ip-d", t0 + 10 * 60_000 + 1)).toBe(0);
  });
});

describe("checkRateLimit (Upstash)", () => {
  const original = { url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN };
  afterEach(() => {
    vi.unstubAllGlobals();
    process.env.UPSTASH_REDIS_REST_URL = original.url;
    process.env.UPSTASH_REDIS_REST_TOKEN = original.token;
    if (original.url === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    if (original.token === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  function configure(fetchMock: ReturnType<typeof vi.fn>) {
    process.env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "secret";
    vi.stubGlobal("fetch", fetchMock);
  }
  const reply = (count: number, ttl: number) =>
    new Response(JSON.stringify([{ result: count }, { result: 1 }, { result: ttl }]), { status: 200 });

  it("laisse passer sous la limite et bloque au-delà avec le TTL de Redis", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(reply(3, 500)).mockResolvedValueOnce(reply(9, 321));
    configure(fetchMock);
    expect(await checkRateLimit("ip-r1")).toBe(0);
    expect(await checkRateLimit("ip-r1")).toBe(321);
    expect(fetchMock.mock.calls[0][0]).toBe("https://example.upstash.io/pipeline");
    expect((fetchMock.mock.calls[0][1] as RequestInit).headers).toMatchObject({ Authorization: "Bearer secret" });
  });

  it("retombe sur la mémoire si Redis est injoignable", async () => {
    configure(vi.fn().mockRejectedValue(new Error("réseau")));
    expect(await checkRateLimit("ip-r2")).toBe(0);
  });
});
