import "server-only";
import sharp from "sharp";
import type { CloudflareConfig } from "./env";
import { GenerationError } from "./errors";
import type { InpaintInput } from "./fallback";

/**
 * Moteur de secours : Stable Diffusion 1.5 inpainting sur Cloudflare Workers AI.
 * L'offre gratuite donne 10 000 « neurons » par jour (remise à zéro à 00:00 UTC), sans carte bancaire, sur un compte distinct de
 * Hugging Face. Qualité en retrait par rapport à SDXL : c'est un relais quand le quota principal est épuisé, pas un remplaçant.
 */
export const CLOUDFLARE_MODEL = "@cf/runwayml/stable-diffusion-v1-5-inpainting";

/** Résolution native de SD 1.5 : plus grand coûte plus de « neurons » sans rendre mieux. La sortie est ré-agrandie à la composition. */
const SIDE = 512;
const MASK_THRESHOLD = 127;

/** Secondes jusqu'à la prochaine remise à zéro du quota gratuit (minuit UTC). */
export function secondsUntilMidnightUtc(now = new Date()): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(60, Math.ceil((next - now.getTime()) / 1000));
}

const QUOTA_RE = /daily free allocation|neurons|quota|rate.?limit|too many requests/i;

/** Traduit un refus de l'API Cloudflare en message affichable + statut. Aucun secret n'entre dans le journal. */
export function mapCloudflareError(status: number, body: string): GenerationError {
  if (status === 429 || (status !== 401 && status !== 403 && QUOTA_RE.test(body))) {
    return new GenerationError(
      "Le quota gratuit Cloudflare est épuisé. Il se renouvelle chaque jour : réessayez plus tard.",
      429,
      secondsUntilMidnightUtc(),
    );
  }
  if (status === 401 || status === 403) {
    console.error("[generate] Clé Cloudflare refusée (vérifiez CLOUDFLARE_API_TOKEN : droit « Workers AI » requis).");
    return new GenerationError("La clé Cloudflare est refusée. Vérifiez CLOUDFLARE_API_TOKEN.", 502);
  }
  console.error(`[generate] Échec Cloudflare : HTTP ${status}`, body.slice(0, 300));
  return new GenerationError("La génération a échoué côté IA. Réessayez.", 502);
}

/** L'API attend les fichiers sous forme de tableaux d'octets (0-255) dans le JSON. */
const bytes = (buffer: Buffer): number[] => Array.from(buffer);

/** Photo et masque à la résolution du modèle. Masque : blanc = à repeindre, strictement noir et blanc. */
export async function prepareCloudflareInputs(input: Pick<InpaintInput, "image" | "layer">) {
  const image = await sharp(input.image).resize(SIDE, SIDE, { fit: "fill" }).png().toBuffer();
  // Le masque du calque est son canal alpha ; deux passes car sharp n'enchaîne pas l'extraction de canal avec un redimensionnement.
  const alpha = await sharp(input.layer).ensureAlpha().extractChannel(3).toBuffer();
  const mask = await sharp(alpha).resize(SIDE, SIDE, { fit: "fill" }).threshold(MASK_THRESHOLD).toColourspace("b-w").png().toBuffer();
  return { image, mask };
}

/** Décode la réponse : octets d'image bruts (cas normal) ou enveloppe JSON `{ result: { image } }` en base64. */
async function readImage(res: Response): Promise<Buffer> {
  const type = res.headers.get("content-type") ?? "";
  if (type.startsWith("image/")) return Buffer.from(await res.arrayBuffer());
  if (type.includes("json")) {
    const data = (await res.json()) as { result?: { image?: string } | string };
    const b64 = typeof data.result === "string" ? data.result : data.result?.image;
    if (b64) return Buffer.from(b64, "base64");
  }
  throw new GenerationError("La génération a échoué côté IA. Réessayez.", 502);
}

export async function cloudflareInpaint(config: CloudflareConfig, input: InpaintInput): Promise<Buffer> {
  const { image, mask } = await prepareCloudflareInputs(input);
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(config.accountId)}/ai/run/${CLOUDFLARE_MODEL}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: input.prompt,
        negative_prompt: input.negativePrompt,
        image: bytes(image),
        mask: bytes(mask),
        height: SIDE,
        width: SIDE,
        num_steps: 20,
        strength: 1,
        guidance: 7.5,
      }),
      signal: AbortSignal.timeout(input.timeoutMs),
    });
  } catch (err) {
    if (err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError")) {
      throw new GenerationError("La génération prend trop de temps (le service IA est chargé). Réessayez.", 504);
    }
    console.error("[generate] Cloudflare injoignable :", err instanceof Error ? err.message : err);
    throw new GenerationError("La génération a échoué côté IA. Réessayez.", 502);
  }

  if (!res.ok) throw mapCloudflareError(res.status, await res.text().catch(() => ""));
  return readImage(res);
}
