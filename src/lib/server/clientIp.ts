/**
 * Adresse du client pour la limite de débit. Sur Vercel (`x-vercel-forwarded-for`, `x-real-ip`) et sur Render (`cf-connecting-ip`, posé par Cloudflare), ces en-têtes sont posés par la
 * plateforme et ne peuvent pas être forgés par le client, contrairement à un `x-forwarded-for` envoyé par l'appelant :
 * on les préfère. `x-forwarded-for` ne sert qu'en dernier recours (hors Vercel, derrière votre propre proxy).
 */
export function clientIp(headers: Pick<Headers, "get">): string {
  const trusted = headers.get("x-vercel-forwarded-for") ?? headers.get("cf-connecting-ip") ?? headers.get("x-real-ip");
  const ip = trusted?.split(",")[0]?.trim() || headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return ip || "local";
}
