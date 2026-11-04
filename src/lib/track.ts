/** Événements d'usage autorisés (liste fermée : rien de libre ne part vers le serveur). */
export const TRACK_EVENTS = ["download_image", "download_collage", "download_sheet_jpg", "download_sheet_pdf", "install_app"] as const;
export type TrackEvent = (typeof TRACK_EVENTS)[number];

export function isTrackEvent(v: unknown): v is TrackEvent {
  return typeof v === "string" && (TRACK_EVENTS as readonly string[]).includes(v);
}

/** Envoi « tire et oublie » : ne bloque jamais l'interface, ignore les échecs, respecte Do Not Track. */
export function track(name: TrackEvent): void {
  try {
    if (typeof navigator === "undefined" || navigator.doNotTrack === "1") return;
    const body = new Blob([JSON.stringify({ name })], { type: "application/json" });
    if (!navigator.sendBeacon?.("/api/event", body)) {
      void fetch("/api/event", { method: "POST", body, keepalive: true }).catch(() => {});
    }
  } catch {
    // Statistiques facultatives.
  }
}
