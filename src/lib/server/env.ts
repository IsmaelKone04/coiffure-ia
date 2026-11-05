import "server-only";

// `server-only` fait échouer le build si ce module est importé depuis un composant client :
// le token ne peut donc jamais finir dans le bundle navigateur.
export class MissingTokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MissingTokenError";
  }
}

export function getHfToken(): `hf_${string}` {
  const token = process.env.HF_API_TOKEN?.trim();
  if (!token) throw new MissingTokenError("HF_API_TOKEN manquant (voir .env.example).");
  // Détecte tôt un collage approximatif (guillemets, espace, mauvais secret) plutôt qu'un 401 obscur.
  if (!/^hf_[A-Za-z0-9]+$/.test(token)) {
    throw new MissingTokenError("HF_API_TOKEN invalide : un token Hugging Face commence par « hf_ ».");
  }
  return token as `hf_${string}`;
}

const HF_TOKEN_RE = /^hf_[A-Za-z0-9]+$/;
/** Noms de variables des jetons Hugging Face, dans l'ordre d'essai : HF_API_TOKEN, puis HF_API_TOKEN_2 à _5. */
const HF_TOKEN_KEYS = ["HF_API_TOKEN", "HF_API_TOKEN_2", "HF_API_TOKEN_3", "HF_API_TOKEN_4", "HF_API_TOKEN_5"] as const;

/**
 * Jetons Hugging Face valides, avec l'identifiant de moteur de chacun (`hf`, `hf-2`…).
 * Le quota ZeroGPU est décompté par compte : chaque jeton supplémentaire est un moteur de relais à part entière.
 */
export function hfTokens(env: Record<string, string | undefined> = process.env): { id: string; token: `hf_${string}` }[] {
  return HF_TOKEN_KEYS.flatMap((key, i) => {
    const token = env[key]?.trim();
    return token && HF_TOKEN_RE.test(token) ? [{ id: i === 0 ? "hf" : `hf-${i + 1}`, token: token as `hf_${string}` }] : [];
  });
}

export interface CloudflareConfig {
  accountId: string;
  apiToken: string;
}

/** Identifiants Cloudflare Workers AI (offre gratuite : 10 000 « neurons » par jour) ; `null` si absents ou incomplets. */
export function cloudflareConfig(env: Record<string, string | undefined> = process.env): CloudflareConfig | null {
  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = env.CLOUDFLARE_API_TOKEN?.trim();
  // Un identifiant mal formé (typiquement le jeton collé à sa place) finirait dans l'URL, donc dans les erreurs et les journaux.
  return accountId && apiToken && CF_ACCOUNT_RE.test(accountId) ? { accountId, apiToken } : null;
}

/** Un identifiant de compte Cloudflare : 32 caractères hexadécimaux. */
const CF_ACCOUNT_RE = /^[0-9a-f]{32}$/i;

export const HF_STEPS_DEFAULT = 20;

/**
 * Nombre d'étapes de calcul demandées au Space (`HF_STEPS`, 8 à 30, défaut 20).
 * Le quota ZeroGPU se compte en secondes de GPU, proportionnelles aux étapes : moins d'étapes = plus d'essais par jour, au prix d'un rendu un peu moins fin.
 */
export function hfSteps(env: Record<string, string | undefined> = process.env): number {
  const n = Number.parseInt(env.HF_STEPS?.trim() ?? "", 10);
  return Number.isFinite(n) ? Math.min(30, Math.max(8, n)) : HF_STEPS_DEFAULT;
}

/** Familles de moteurs reconnues par `GENERATION_PROVIDERS`. */
export const PROVIDER_GROUPS = ["hf", "cloudflare"] as const;

/** Ordre d'essai des moteurs (`GENERATION_PROVIDERS`, ex. « hf,cloudflare ») ; par défaut Hugging Face puis Cloudflare. */
export function providerOrder(env: Record<string, string | undefined> = process.env): string[] {
  const raw = env.GENERATION_PROVIDERS?.trim();
  return (raw ? raw.split(",") : [...PROVIDER_GROUPS]).map((s) => s.trim().toLowerCase()).filter(Boolean);
}

/** Space Hugging Face d'essayage virtuel (endpoint `/tryon`). Configurable pour basculer vite s'il disparaît. */
export function getTryOnSpaceId(): string {
  return process.env.HF_TRYON_SPACE_ID?.trim() || "yisol/IDM-VTON";
}

/** Space Hugging Face qui fait l'inpainting. Configurable pour basculer vite si celui-ci disparaît. */
export function getSpaceId(): string {
  return process.env.HF_SPACE_ID?.trim() || "diffusers/stable-diffusion-xl-inpainting";
}

/** Problèmes de configuration détectables sans rien appeler ; vide si tout est bon. Pur, donc testable. */
export function envProblems(env: Record<string, string | undefined> = process.env): string[] {
  const problems: string[] = [];
  for (const key of HF_TOKEN_KEYS) {
    const value = env[key]?.trim();
    if (value && !HF_TOKEN_RE.test(value)) problems.push(`${key} invalide : il doit commencer par « hf_ » (guillemets ou espaces ?).`);
  }
  const cfAccount = env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cfToken = env.CLOUDFLARE_API_TOKEN?.trim();
  if (Boolean(cfAccount) !== Boolean(cfToken)) {
    problems.push("Cloudflare à moitié configuré : CLOUDFLARE_ACCOUNT_ID et CLOUDFLARE_API_TOKEN vont ensemble (moteur de secours ignoré).");
  }
  if (cfAccount && !CF_ACCOUNT_RE.test(cfAccount)) {
    problems.push(
      "CLOUDFLARE_ACCOUNT_ID invalide : l'identifiant de compte fait 32 caractères hexadécimaux (le jeton d'API va dans CLOUDFLARE_API_TOKEN). Moteur Cloudflare ignoré.",
    );
  }
  const unknown = providerOrder(env).filter((name) => !(PROVIDER_GROUPS as readonly string[]).includes(name));
  if (unknown.length > 0) {
    problems.push(`GENERATION_PROVIDERS : moteur inconnu (${unknown.join(", ")}). Valeurs possibles : ${PROVIDER_GROUPS.join(", ")}.`);
  }
  // Aucun moteur utilisable (ni jeton HF valide, ni Cloudflare complet) : on le dit, sauf si un jeton mal formé a déjà été signalé.
  const configured =
    (providerOrder(env).includes("hf") && hfTokens(env).length > 0) || (providerOrder(env).includes("cloudflare") && cloudflareConfig(env) !== null);
  if (!configured && problems.length === 0) {
    problems.push("Aucun moteur IA configuré (HF_API_TOKEN, ou CLOUDFLARE_ACCOUNT_ID et CLOUDFLARE_API_TOKEN) : la génération renverra 503.");
  }
  for (const key of ["HF_SPACE_ID", "HF_TRYON_SPACE_ID"]) {
    const v = env[key]?.trim();
    if (v && !/^[\w.-]+\/[\w.-]+$/.test(v)) problems.push(`${key} invalide : format attendu « auteur/nom-du-space ».`);
  }
  const url = env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (Boolean(url) !== Boolean(upstashToken)) {
    problems.push("Upstash à moitié configuré : UPSTASH_REDIS_REST_URL et UPSTASH_REDIS_REST_TOKEN vont ensemble (limite en mémoire utilisée).");
  } else if (url && !/^https:\/\//.test(url)) {
    problems.push("UPSTASH_REDIS_REST_URL doit commencer par https://.");
  }
  if (Object.keys(env).some((k) => k.startsWith("NEXT_PUBLIC_") && /TOKEN|SECRET/i.test(k))) {
    problems.push("Une variable NEXT_PUBLIC_* contient TOKEN ou SECRET : elle serait exposée au navigateur.");
  }
  return problems;
}
