import "server-only";
import { cloudflareInpaint } from "./cloudflareAi";
import { cloudflareConfig, getSpaceId, hfSteps, hfTokens, providerOrder } from "./env";
import type { InpaintProvider } from "./fallback";
import { inpaint as hfInpaint } from "./hfSpace";

/**
 * Moteurs disponibles, dans l'ordre d'essai (`GENERATION_PROVIDERS`, par défaut Hugging Face puis Cloudflare).
 * Un moteur sans identifiants est simplement absent : on n'échoue jamais à cause d'un secours non configuré.
 * Chaque jeton Hugging Face est un moteur à part (quota ZeroGPU décompté par compte).
 */
export function buildProviders(env: Record<string, string | undefined> = process.env): InpaintProvider[] {
  const hf: InpaintProvider[] = hfTokens(env).map(({ id, token }) => ({
    id,
    inpaint: (input) => hfInpaint({ spaceId: getSpaceId(), token, steps: hfSteps(env), ...input }),
  }));

  const cf = cloudflareConfig(env);
  const cloudflare: InpaintProvider[] = cf ? [{ id: "cloudflare", inpaint: (input) => cloudflareInpaint(cf, input) }] : [];

  const groups: Record<string, InpaintProvider[]> = { hf, cloudflare };
  return providerOrder(env).flatMap((name) => groups[name] ?? []);
}
