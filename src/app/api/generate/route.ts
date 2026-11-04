import { NextResponse, type NextRequest } from "next/server";
import { buildHairPrompt, getHairColor } from "@/lib/hairColors";
import { getHairstyle } from "@/lib/hairstyles";
import { compositeResult, prepareInputs } from "@/lib/server/compose";
import { buildProviders } from "@/lib/server/engines";
import { GenerationError } from "@/lib/server/errors";
import { inpaintWithFallback } from "@/lib/server/fallback";
import { logEvent } from "@/lib/server/log";
import { clientIp } from "@/lib/server/clientIp";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { sniffImage } from "@/lib/server/sniff";

export const runtime = "nodejs";
// Plafond d'une fonction Vercel Hobby : le Space ZeroGPU peut mettre 10 à 40 s (file d'attente, réveil du GPU).
export const maxDuration = 60;

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_MASK_BYTES = 1024 * 1024;
// Marge sous la limite Vercel (4,5 Mo de corps de requête).
const MAX_BODY_BYTES = 4.4 * 1024 * 1024;
const GENERATION_TIMEOUT_MS = 50_000;

const NEGATIVE_PROMPT =
  "bald, hat, cap, hood, deformed, disfigured, blurry, low quality, cartoon, painting, text, watermark, extra face";

function fail(message: string, status: number, retryAfter?: number) {
  return NextResponse.json(
    { error: message },
    { status, headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined },
  );
}

/** Refuse les appels venus d'un autre site : un tiers ne doit pas pouvoir dépenser votre quota GPU depuis son navigateur. */
function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // appels non-navigateur (curl, tests) : pas d'en-tête Origin
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    logEvent({ event: "generate.refused", status: 403, reason: "origin" });
    return fail("Origine non autorisée.", 403);
  }

  // Les clés (Hugging Face, Cloudflare) ne sortent jamais du serveur : ni dans la réponse, ni dans les logs.
  const providers = buildProviders();
  if (providers.length === 0) {
    console.error("[generate] Aucun moteur IA configuré (HF_API_TOKEN, ou CLOUDFLARE_ACCOUNT_ID et CLOUDFLARE_API_TOKEN).");
    return fail("La génération n'est pas configurée sur le serveur.", 503);
  }

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return fail("Image trop lourde.", 413);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("Requête invalide.", 400);
  }
  const image = form.get("image");
  const mask = form.get("mask");
  const styleId = form.get("styleId");
  if (!(image instanceof File) || !(mask instanceof File) || typeof styleId !== "string") {
    return fail("Requête incomplète : image, masque et coiffure sont requis.", 400);
  }
  if (image.size > MAX_IMAGE_BYTES || mask.size > MAX_MASK_BYTES) return fail("Image trop lourde.", 413);

  // Le prompt vient du catalogue serveur, jamais du client : pas de texte libre à faire passer par notre quota.
  const style = getHairstyle(styleId);
  if (!style) return fail("Coiffure inconnue.", 400);

  // Couleur optionnelle, validée contre le catalogue : « natural » (ou absente) laisse la couleur de la coupe.
  const colorId = form.get("colorId");
  if (colorId !== null && (typeof colorId !== "string" || !getHairColor(colorId))) return fail("Couleur inconnue.", 400);

  const imageBytes = Buffer.from(await image.arrayBuffer());
  const maskBytes = Buffer.from(await mask.arrayBuffer());
  // On vérifie le contenu réel des fichiers, pas le type annoncé : la photo est un JPEG/PNG, le masque un PNG.
  if (!sniffImage(imageBytes) || sniffImage(maskBytes) !== "png") {
    return fail("Format d'image non pris en charge.", 415);
  }

  const wait = await checkRateLimit(clientIp(req.headers));
  if (wait > 0) {
    logEvent({ event: "generate.refused", status: 429, reason: "rate-limit", styleId });
    return fail("Trop de demandes. Patientez un moment avant de réessayer.", 429, wait);
  }

  const started = Date.now();
  try {
    const prep = await prepareInputs(imageBytes, maskBytes);
    // Hugging Face d'abord ; si son quota du jour est épuisé (ou s'il est en panne), le moteur suivant prend le relais.
    const { image: generated, provider } = await inpaintWithFallback(providers, {
      image: prep.modelImage,
      layer: prep.modelLayer,
      prompt: buildHairPrompt(style.prompt, colorId),
      negativePrompt: NEGATIVE_PROMPT,
      timeoutMs: GENERATION_TIMEOUT_MS,
    });
    const result = await compositeResult(prep, generated);
    logEvent({ event: "generate.ok", status: 200, ms: Date.now() - started, styleId, colorId: colorId ?? undefined, provider });

    return new Response(new Uint8Array(result), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof GenerationError) {
      logEvent({ event: "generate.failed", status: err.status, ms: Date.now() - started, styleId, reason: err.message });
      return fail(err.message, err.status, err.retryAfterSeconds);
    }
    logEvent({ event: "generate.error", status: 500, ms: Date.now() - started, styleId, reason: err instanceof Error ? err.message : "inconnue" });
    return fail("Une erreur est survenue pendant la génération.", 500);
  }
}
