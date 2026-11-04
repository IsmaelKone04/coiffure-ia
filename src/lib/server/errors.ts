/** Erreur « métier » de la génération : porte le statut HTTP et un message affichable tel quel à l'utilisateur. */
export class GenerationError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "GenerationError";
  }
}
