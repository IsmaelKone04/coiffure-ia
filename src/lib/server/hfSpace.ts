import "server-only";
import { Client, handle_file } from "@gradio/client";
import { GenerationError } from "./errors";

export interface InpaintRequest {
  spaceId: string;
  token: `hf_${string}`;
  /** Photo carrée 1024 (JPEG) et calque dont le canal alpha est le masque (PNG). */
  image: Buffer;
  layer: Buffer;
  prompt: string;
  negativePrompt: string;
  timeoutMs: number;
  /** Étapes de calcul du Space (défaut 20) ; voir `hfSteps`. */
  steps?: number;
}

interface GradioFile {
  url?: string | null;
  path?: string | null;
}

const QUOTA_RE = /quota|exceeded|too many requests|rate.?limit/i;

/**
 * Adresse publique d'un Space : nom en minuscules, tout caractère non alphanumérique remplacé par « - ».
 * On la calcule nous-mêmes : le client Gradio interroge sinon l'API du Hub et convertit n'importe quelle
 * panne de cet appel en « Space metadata could not be loaded », sans dire pourquoi.
 */
export function spaceUrl(spaceId: string): string {
  return `https://${spaceId.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.hf.space`;
}

/** Traduit une erreur technique du Space/Gradio en message clair + statut HTTP. `tag` identifie la route dans les logs. */
export function mapError(err: unknown, spaceId: string, tag: string): GenerationError {
  if (err instanceof GenerationError) return err;
  const text = err instanceof Error ? err.message : String(err);
  const cause = err instanceof Error && err.cause instanceof Error ? (err.cause as Error & { code?: string }) : null;

  // Un token absent ou invalide n'est pas rejeté : le Space traite l'appel en anonyme (quota minuscule) et
  // répond « Authenticate with a Hugging Face token ». Ce n'est pas un quota à attendre, c'est un token à corriger.
  if (/authenticate with a hugging face token/i.test(text)) {
    console.error(`[${tag}] Token Hugging Face non reconnu par le Space (traité comme anonyme).`);
    return new GenerationError("Le token Hugging Face n'est pas reconnu. Vérifiez HF_API_TOKEN.", 502);
  }
  if (QUOTA_RE.test(text)) {
    return new GenerationError(
      "Le quota GPU gratuit de Hugging Face est épuisé. Il se renouvelle chaque jour : réessayez plus tard.",
      429,
      3600,
    );
  }
  if (cause?.code && /CERT|SELF_SIGNED|UNABLE_TO_VERIFY/.test(cause.code)) {
    // Proxy d'entreprise qui réécrit le TLS : Node ne connaît pas son certificat racine.
    console.error(`[${tag}] TLS refusé :`, cause.code, "— lancez Node avec NODE_USE_SYSTEM_CA=1.");
    return new GenerationError("Connexion sécurisée à Hugging Face impossible depuis ce serveur (certificat).", 502);
  }
  if (/401|403|unauthorized|invalid (credentials|token)|forbidden/i.test(text)) {
    return new GenerationError("Le token Hugging Face est refusé. Vérifiez HF_API_TOKEN.", 502);
  }
  if (/paused|sleeping|building|starting|not found|404|could not get space config|runtime/i.test(text)) {
    console.error(`[${tag}] Space indisponible :`, spaceId, text);
    return new GenerationError("Le service IA démarre ou est indisponible. Réessayez dans une minute.", 503, 60);
  }
  console.error(`[${tag}] Échec du Space :`, text, cause ? `(cause : ${cause.code ?? cause.message})` : "");
  return new GenerationError("La génération a échoué côté IA. Réessayez.", 502);
}

interface SpaceCall {
  spaceId: string;
  token: `hf_${string}`;
  /** Ex. « /predict ». */
  endpoint: string;
  payload: Record<string, unknown>;
  /** Au-delà, on abandonne et on libère la fonction serverless (limite Vercel Hobby). */
  timeoutMs: number;
  tag: string;
}

/** Envoie un fichier au Space. Le type MIME compte : Gradio s'en sert pour nommer et valider le fichier. */
export function spaceFile(data: Buffer, type: "image/jpeg" | "image/png") {
  return handle_file(new Blob([new Uint8Array(data)], { type }));
}

/**
 * Appelle un endpoint d'un Space et renvoie ses sorties brutes.
 * Toute erreur ressort en `GenerationError` (message affichable + statut HTTP).
 */
async function callSpace(call: SpaceCall): Promise<unknown[]> {
  const started = Date.now();
  try {
    return await callSpaceOnce(call);
  } catch (err) {
    // Un Space qui se réveille ou une coupure réseau passagère se règlent souvent en quelques secondes : un seul nouvel essai,
    // et seulement s'il reste assez de temps dans le budget de la fonction. Quota, token et délai dépassé ne sont jamais rejoués.
    const remaining = call.timeoutMs - (Date.now() - started) - RETRY_DELAY_MS;
    if (isRetryable(err) && remaining >= MIN_RETRY_BUDGET_MS) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      return callSpaceOnce({ ...call, timeoutMs: remaining });
    }
    throw err;
  }
}

const RETRY_DELAY_MS = 2000;
const MIN_RETRY_BUDGET_MS = 15_000;

/** Erreurs passagères : Space indisponible (503) ou échec technique côté IA (502 sans token/TLS en cause). */
export function isRetryable(err: unknown): boolean {
  return err instanceof GenerationError && (err.status === 503 || (err.status === 502 && err.message.startsWith("La génération a échoué")));
}

async function callSpaceOnce(call: SpaceCall): Promise<unknown[]> {
  let client: Client | null = null;
  try {
    // Le token authentifie l'appel côté serveur : le quota ZeroGPU est décompté de ce compte, jamais du navigateur.
    client = await Client.connect(spaceUrl(call.spaceId), { token: call.token });

    // `predict` (et non `submit`) : il lève les erreurs du Space, dont « quota ZeroGPU dépassé » que `submit` avale en silence.
    const pending = client.predict(call.endpoint, call.payload);

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new GenerationError("La génération prend trop de temps (le service IA est chargé). Réessayez.", 504)),
        call.timeoutMs,
      );
    });
    // Si le délai gagne, l'appel abandonné finira de son côté : on évite le rejet non géré.
    pending.catch(() => {});

    try {
      return (await Promise.race([pending, timeout])).data as unknown[];
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    throw mapError(err, call.spaceId, call.tag);
  } finally {
    client?.close();
  }
}

/** Télécharge l'image d'une sortie Gradio (fichier hébergé temporairement par le Space). */
async function downloadOutput(output: GradioFile | null | undefined, spaceId: string, tag: string): Promise<Buffer> {
  try {
    const url = output?.url ?? output?.path;
    if (!url) throw new Error("Réponse du Space sans image.");
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`Téléchargement du résultat : HTTP ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  } catch (err) {
    throw mapError(err, spaceId, tag);
  }
}

/** Appelle le Space d'inpainting et renvoie l'image générée (carré 1024). */
export async function inpaint(req: InpaintRequest): Promise<Buffer> {
  const data = await callSpace({
    spaceId: req.spaceId,
    token: req.token,
    endpoint: "/predict",
    timeoutMs: req.timeoutMs,
    tag: "generate",
    payload: {
      input_image: {
        background: spaceFile(req.image, "image/jpeg"),
        layers: [spaceFile(req.layer, "image/png")],
        composite: null,
        id: null,
      },
      prompt: req.prompt,
      negative_prompt: req.negativePrompt,
      guidance_scale: 7.5,
      steps: req.steps ?? 20,
      strength: 0.99,
      scheduler: "EulerDiscreteScheduler",
    },
  });

  // La sortie est un composant « slider » : [[avant, après]].
  const output = (data[0] as GradioFile[] | undefined)?.[1] ?? null;
  return downloadOutput(output, req.spaceId, "generate");
}

export interface TryOnSpaceRequest {
  spaceId: string;
  token: `hf_${string}`;
  /** Personne et vêtement, déjà cadrés en 768×1024 (JPEG). */
  person: Buffer;
  garment: Buffer;
  /** Description en anglais du vêtement (« a plain crew-neck t-shirt »). */
  description: string;
  timeoutMs: number;
}

/**
 * Appelle un Space de virtual try-on de type IDM-VTON (endpoint `/tryon`) et renvoie l'image habillée (768×1024).
 * Le masque automatique de ce Space ne couvre que le haut du corps.
 */
export async function tryOn(req: TryOnSpaceRequest): Promise<Buffer> {
  const data = await callSpace({
    spaceId: req.spaceId,
    token: req.token,
    endpoint: "/tryon",
    timeoutMs: req.timeoutMs,
    tag: "tryon",
    payload: {
      // Éditeur d'image : sans calque, le Space calcule lui-même le masque (is_checked).
      dict: { background: spaceFile(req.person, "image/jpeg"), layers: [], composite: null },
      garm_img: spaceFile(req.garment, "image/jpeg"),
      garment_des: req.description,
      is_checked: true,
      is_checked_crop: false,
      denoise_steps: 30,
      seed: 42,
    },
  });

  // Sorties : [image habillée, image masquée de contrôle].
  return downloadOutput(data[0] as GradioFile | undefined, req.spaceId, "tryon");
}
