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
  const token = env.HF_API_TOKEN?.trim();
  if (!token) problems.push("HF_API_TOKEN manquant : la génération renverra 503.");
  else if (!/^hf_[A-Za-z0-9]+$/.test(token)) problems.push("HF_API_TOKEN invalide : il doit commencer par « hf_ » (guillemets ou espaces ?).");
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
