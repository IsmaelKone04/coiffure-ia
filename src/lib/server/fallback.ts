import "server-only";
import { GenerationError } from "./errors";

/** Ce qu'un moteur d'inpainting reçoit : la photo carrée 1024 (JPEG) et le calque dont le canal alpha est le masque (PNG). */
export interface InpaintInput {
  image: Buffer;
  layer: Buffer;
  prompt: string;
  negativePrompt: string;
  timeoutMs: number;
}

/** Un moteur d'IA capable de repeindre la zone du masque. Il renvoie l'image générée (le carré, quelle qu'en soit la taille). */
export interface InpaintProvider {
  /** Identifiant stable : journal, ordre `GENERATION_PROVIDERS`, mise de côté du quota. */
  id: string;
  inpaint(input: InpaintInput): Promise<Buffer>;
}

/** Moteurs laissés de côté jusqu'à l'instant `until` (ms) : quota épuisé ou service en panne, avec l'erreur d'origine. */
const sidelined = new Map<string, { until: number; error: GenerationError }>();

/** En dessous, inutile de lancer un moteur de plus : il n'aurait pas le temps de répondre. */
const MIN_ATTEMPT_MS = 8_000;
const DEFAULT_SIDELINE_SECONDS = 3600;

/** Oublie tous les moteurs mis de côté (tests). */
export function resetSidelined() {
  sidelined.clear();
}

export interface InpaintResult {
  image: Buffer;
  /** Moteur qui a répondu. */
  provider: string;
}

/** Un moteur qui n'a pas répondu : l'erreur, le délai avant de pouvoir le réessayer, et s'il a réellement été appelé. */
interface Failure {
  error: GenerationError;
  waitSeconds: number;
  ran: boolean;
}

const QUOTA_ALL = "Les moteurs IA gratuits ont atteint leur quota. Il se renouvelle chaque jour : réessayez plus tard.";

/** Le relais n'a de sens que pour une panne ou un quota (5xx, 429) : une entrée invalide échouerait partout. */
function canFallBack(error: GenerationError): boolean {
  return error.status === 429 || error.status >= 500;
}

function toGenerationError(err: unknown): GenerationError {
  return err instanceof GenerationError ? err : new GenerationError("La génération a échoué côté IA. Réessayez.", 502);
}

/** Erreur finale quand aucun moteur n'a répondu. */
function finalError(failures: Failure[], providerCount: number): GenerationError {
  const shortest = Math.min(...failures.map((f) => f.waitSeconds));
  // Tous en quota : un seul message utile, et le plus court délai avant qu'un moteur redevienne disponible.
  if (failures.every((f) => f.error.status === 429)) {
    const message = providerCount > 1 ? QUOTA_ALL : failures[0].error.message;
    return new GenerationError(message, 429, shortest);
  }
  // Sinon : la panne du dernier moteur réellement appelé (un nouvel essai a une chance), à défaut la plus courte attente.
  const ran = failures.filter((f) => f.ran);
  if (ran.length > 0) return ran[ran.length - 1].error;
  const soonest = failures.find((f) => f.waitSeconds === shortest) ?? failures[0];
  return new GenerationError(soonest.error.message, soonest.error.status, soonest.waitSeconds);
}

/**
 * Essaie les moteurs dans l'ordre jusqu'à ce que l'un réponde.
 *
 * - Un moteur dont le quota est épuisé (429) ou qui est indisponible avec un délai conseillé (503) est mis de côté pour
 *   ce délai : les demandes suivantes passent directement au moteur suivant, sans attendre un refus de plus.
 * - Les autres échecs (502, 504) ne mettent rien de côté : le prochain essai retentera ce moteur.
 * - Une erreur qui n'est ni un quota ni une panne (entrée invalide) est renvoyée telle quelle, sans relais.
 */
export async function inpaintWithFallback(
  providers: InpaintProvider[],
  input: InpaintInput,
  now: () => number = Date.now,
): Promise<InpaintResult> {
  if (providers.length === 0) throw new GenerationError("La génération n'est pas configurée sur le serveur.", 503);

  const started = now();
  const failures: Failure[] = [];

  for (const provider of providers) {
    const entry = sidelined.get(provider.id);
    if (entry) {
      if (entry.until > now()) {
        failures.push({ error: entry.error, waitSeconds: Math.max(1, Math.ceil((entry.until - now()) / 1000)), ran: false });
        continue;
      }
      sidelined.delete(provider.id);
    }

    const remaining = input.timeoutMs - (now() - started);
    if (failures.some((f) => f.ran) && remaining < MIN_ATTEMPT_MS) break;

    try {
      const image = await provider.inpaint({ ...input, timeoutMs: remaining });
      return { image, provider: provider.id };
    } catch (err) {
      const error = toGenerationError(err);
      if (!canFallBack(error)) throw error;

      const sidelineFor =
        error.status === 429 ? (error.retryAfterSeconds ?? DEFAULT_SIDELINE_SECONDS) : error.status === 503 ? error.retryAfterSeconds : undefined;
      if (sidelineFor) sidelined.set(provider.id, { until: now() + sidelineFor * 1000, error });
      failures.push({ error, waitSeconds: sidelineFor ?? error.retryAfterSeconds ?? 0, ran: true });
    }
  }

  throw finalError(failures, providers.length);
}
