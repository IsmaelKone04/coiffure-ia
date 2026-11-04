import "server-only";

const WINDOW_SECONDS = 10 * 60;
const WINDOW_MS = WINDOW_SECONDS * 1000;
const MAX_PER_WINDOW = 8;

const hits = new Map<string, number[]>();

/**
 * Limiteur en mémoire, par IP. Sur Vercel chaque instance serverless a le sien : c'est un garde-fou
 * contre les boucles et les abus triviaux, pas une protection stricte (voir `checkRateLimit` pour la version partagée).
 * Renvoie le nombre de secondes à attendre, ou 0 si la requête passe.
 */
export function checkRateLimitMemory(key: string, now = Date.now()): number {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(key, recent);
    return Math.ceil((recent[0] + WINDOW_MS - now) / 1000);
  }
  recent.push(now);
  hits.set(key, recent);

  // Évite que la table grossisse indéfiniment sur une instance longue.
  if (hits.size > 5000) {
    for (const [k, times] of hits) if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
  }
  return 0;
}

/**
 * Compteur partagé entre toutes les instances via l'API REST d'Upstash Redis (offre gratuite, compatible Vercel KV).
 * Fenêtre fixe de 10 minutes : INCR, puis EXPIRE à la première requête de la fenêtre, TTL pour le délai d'attente.
 * Renvoie null si le service est injoignable : l'appelant retombe alors sur le limiteur mémoire plutôt que de bloquer tout le monde.
 */
async function checkRateLimitRemote(key: string, url: string, token: string): Promise<number | null> {
  try {
    const redisKey = `coiffureia:rl:${key}`;
    const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, WINDOW_SECONDS, "NX"],
        ["TTL", redisKey],
      ]),
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    const out = (await res.json()) as { result?: unknown }[];
    const count = Number(out[0]?.result);
    const ttl = Number(out[2]?.result);
    if (!Number.isFinite(count)) return null;
    if (count <= MAX_PER_WINDOW) return 0;
    return Number.isFinite(ttl) && ttl > 0 ? ttl : WINDOW_SECONDS;
  } catch {
    return null;
  }
}

/** Secondes à attendre, ou 0 si la requête passe. Partagé si UPSTASH_REDIS_REST_URL/TOKEN sont définis, sinon en mémoire. */
export async function checkRateLimit(key: string): Promise<number> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (url && token) {
    const remote = await checkRateLimitRemote(key, url, token);
    if (remote !== null) return remote;
  }
  return checkRateLimitMemory(key);
}
