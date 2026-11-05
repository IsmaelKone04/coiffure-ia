import "server-only";

const DEFAULT_WINDOW_SECONDS = 10 * 60;
const DEFAULT_MAX_PER_WINDOW = 8;

/** Entier strictement positif lu dans l'environnement, sinon la valeur par défaut. */
function positiveInt(raw: string | undefined, fallback: number): number {
  const n = Number.parseInt(raw?.trim() ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Plafond par visiteur : `RATE_LIMIT_MAX` requêtes par fenêtre de `RATE_LIMIT_WINDOW_SECONDS` (défaut 8 par 10 minutes).
 * Le quota IA gratuit est commun à tous : pour le ménager, on peut resserrer, par exemple 4 requêtes par 86400 s (un jour).
 */
export function rateLimits(env: Record<string, string | undefined> = process.env): { max: number; windowSeconds: number } {
  return {
    max: positiveInt(env.RATE_LIMIT_MAX, DEFAULT_MAX_PER_WINDOW),
    windowSeconds: positiveInt(env.RATE_LIMIT_WINDOW_SECONDS, DEFAULT_WINDOW_SECONDS),
  };
}

const hits = new Map<string, number[]>();

/**
 * Limiteur en mémoire, par IP. Sur Vercel chaque instance serverless a le sien : c'est un garde-fou
 * contre les boucles et les abus triviaux, pas une protection stricte (voir `checkRateLimit` pour la version partagée).
 * Renvoie le nombre de secondes à attendre, ou 0 si la requête passe.
 */
export function checkRateLimitMemory(key: string, now = Date.now()): number {
  const { max, windowSeconds } = rateLimits();
  const windowMs = windowSeconds * 1000;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return Math.ceil((recent[0] + windowMs - now) / 1000);
  }
  recent.push(now);
  hits.set(key, recent);

  // Évite que la table grossisse indéfiniment sur une instance longue.
  if (hits.size > 5000) {
    for (const [k, times] of hits) if (times.every((t) => now - t >= windowMs)) hits.delete(k);
  }
  return 0;
}

/**
 * Compteur partagé entre toutes les instances via l'API REST d'Upstash Redis (offre gratuite, compatible Vercel KV).
 * Fenêtre fixe (10 minutes par défaut) : INCR, puis EXPIRE à la première requête de la fenêtre, TTL pour le délai d'attente.
 * Renvoie null si le service est injoignable : l'appelant retombe alors sur le limiteur mémoire plutôt que de bloquer tout le monde.
 */
async function checkRateLimitRemote(key: string, url: string, token: string): Promise<number | null> {
  try {
    const { max, windowSeconds } = rateLimits();
    const redisKey = `coiffureia:rl:${key}`;
    const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, windowSeconds, "NX"],
        ["TTL", redisKey],
      ]),
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    const out = (await res.json()) as { result?: unknown }[];
    const count = Number(out[0]?.result);
    const ttl = Number(out[2]?.result);
    if (!Number.isFinite(count)) return null;
    if (count <= max) return 0;
    return Number.isFinite(ttl) && ttl > 0 ? ttl : windowSeconds;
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
