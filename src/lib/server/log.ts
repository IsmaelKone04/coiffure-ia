import "server-only";

/**
 * Journal structuré : une ligne JSON par événement, lisible dans les logs Vercel.
 * Jamais d'IP, de photo, de masque ni de token : seulement des identifiants du catalogue et des durées.
 */
export type LogFields = {
  event: string;
  status?: number;
  ms?: number;
  styleId?: string;
  colorId?: string;
  /** Moteur IA qui a répondu (identifiant, jamais de clé). */
  provider?: string;
  reason?: string;
};

export function logEvent(fields: LogFields) {
  const line = JSON.stringify({ t: new Date().toISOString(), ...fields });
  if (fields.status !== undefined && fields.status >= 500) console.error(line);
  else console.log(line);
}
