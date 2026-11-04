import { NextResponse, type NextRequest } from "next/server";
import { getGarment } from "@/lib/garments";
import { getHfToken, getTryOnSpaceId, MissingTokenError } from "@/lib/server/env";
import { GenerationError } from "@/lib/server/errors";
import { tryOn } from "@/lib/server/hfSpace";
import { clientIp } from "@/lib/server/clientIp";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { finishTryOn, prepareTryOn } from "@/lib/server/tryonCompose";
import { isTryOnSlot, TRYON_ENABLED } from "@/lib/tryon";
import type { GarmentSlot } from "@/types/tryon";

export const runtime = "nodejs";
// Plafond d'une fonction Vercel Hobby : le Space ZeroGPU met ~25 s, davantage en cas de file d'attente.
export const maxDuration = 60;

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
// Marge sous la limite Vercel (4,5 Mo de corps de requête).
const MAX_BODY_BYTES = 4.4 * 1024 * 1024;
const GENERATION_TIMEOUT_MS = 50_000;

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

function clientKey(req: NextRequest): string {
  // Préfixe : l'essayage a son propre budget, distinct de celui des coiffures.
  return `tryon:${clientIp(req.headers)}`;
}

export async function POST(req: NextRequest) {
  if (!TRYON_ENABLED) return fail("Fonctionnalité indisponible.", 404);
  if (!isSameOrigin(req)) return fail("Origine non autorisée.", 403);

  // Le token ne sort jamais de ce fichier : ni dans la réponse, ni dans les logs.
  let token: `hf_${string}`;
  try {
    token = getHfToken();
  } catch (err) {
    if (err instanceof MissingTokenError) console.error("[tryon]", err.message);
    return fail("L'essayage n'est pas configuré sur le serveur.", 503);
  }

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return fail("Image trop lourde.", 413);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("Requête invalide.", 400);
  }
  const person = form.get("person");
  const garment = form.get("garment");
  const slot = form.get("slot");
  const templateId = form.get("templateId");
  if (!(person instanceof File) || !(garment instanceof File) || typeof slot !== "string") {
    return fail("Requête incomplète : photo, vêtement et emplacement sont requis.", 400);
  }
  if (person.size > MAX_IMAGE_BYTES || garment.size > MAX_IMAGE_BYTES) return fail("Image trop lourde.", 413);
  if (!isTryOnSlot(slot as GarmentSlot)) {
    return fail("Ce type de vêtement n'est pas encore pris en charge : seuls les hauts le sont pour l'instant.", 400);
  }

  // La description vient du catalogue serveur, jamais du client : pas de texte libre à faire passer par notre quota.
  const template = typeof templateId === "string" ? getGarment(templateId) : undefined;
  if (typeof templateId === "string" && (!template || template.slot !== slot)) return fail("Vêtement inconnu.", 400);
  const description = template?.prompt ?? "a top";

  const wait = await checkRateLimit(clientKey(req));
  if (wait > 0) return fail("Trop de demandes. Patientez un moment avant de réessayer.", 429, wait);

  try {
    const prep = await prepareTryOn(Buffer.from(await person.arrayBuffer()), Buffer.from(await garment.arrayBuffer()));
    const generated = await tryOn({
      spaceId: getTryOnSpaceId(),
      token,
      person: prep.person,
      garment: prep.garment,
      description,
      timeoutMs: GENERATION_TIMEOUT_MS,
    });
    const result = await finishTryOn(prep, generated);

    return new Response(new Uint8Array(result), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof GenerationError) return fail(err.message, err.status, err.retryAfterSeconds);
    console.error("[tryon] erreur inattendue :", err instanceof Error ? err.message : err);
    return fail("Une erreur est survenue pendant l'essayage.", 500);
  }
}
