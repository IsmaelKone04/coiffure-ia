import { logEvent } from "@/lib/server/log";
import { isTrackEvent } from "@/lib/track";

export const runtime = "nodejs";

/** Compteur d'usage : seulement un nom d'événement d'une liste fermée. Ni IP, ni cookie, ni identifiant. */
export async function POST(req: Request) {
  let name: unknown;
  try {
    name = ((await req.json()) as { name?: unknown }).name;
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!isTrackEvent(name)) return new Response(null, { status: 400 });
  logEvent({ event: "usage", reason: name });
  return new Response(null, { status: 204 });
}
