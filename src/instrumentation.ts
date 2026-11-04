/** Exécuté une fois au démarrage du serveur : une mauvaise configuration se voit dans les logs dès le départ. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { envProblems } = await import("@/lib/server/env");
  for (const problem of envProblems()) console.warn(`[config] ${problem}`);
}
