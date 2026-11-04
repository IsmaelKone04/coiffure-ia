"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useStudio } from "@/context/StudioContext";
import { getHairstyle } from "@/lib/hairstyles";

export function GenerateBar() {
  const { photoUrl, selectedStyleId, status, generationError, generate } = useStudio();
  const style = getHairstyle(selectedStyleId);
  const generating = status === "generating";
  // Le masque doit être prêt : il est envoyé à l'IA avec la photo. Après un résultat, on peut tester une autre coupe.
  const ready = Boolean(photoUrl && style && (status === "ready" || status === "done"));

  const hint = !photoUrl
    ? "Commencez par un selfie"
    : status === "segmenting"
      ? "Analyse de la photo en cours…"
      : status === "error"
        ? "Reprenez une photo pour continuer"
        : generating
          ? "Création de votre coupe… 10 à 40 secondes"
          : !style
            ? "Choisissez une coiffure"
            : status === "done"
              ? `Essayez une autre coupe, ou refaites : ${style.label}`
              : `Prêt : ${style.label}`;

  return (
    // Mobile : collé en bas de l'écran pour que le bouton reste atteignable quand la page défile.
    <div className="sticky bottom-0 z-10 mt-2 space-y-2 bg-ink-900/95 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xl lg:static lg:mt-0 lg:bg-transparent lg:pt-4 lg:pb-0 lg:backdrop-blur-none">
      <button
        type="button"
        disabled={!ready || generating}
        onClick={generate}
        className="tap flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-linear-to-r from-brand-400 to-brand-600 text-base font-semibold text-ink-950 shadow-lg shadow-brand-600/25 disabled:from-ink-800 disabled:to-ink-800 disabled:text-ink-400 disabled:shadow-none"
      >
        {generating ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Sparkles className="size-5" aria-hidden />}
        {generating ? "Génération…" : "Essayer cette coupe"}
      </button>
      {generationError && !generating && (
        <p role="alert" className="text-center text-sm text-brand-300">
          {generationError}
        </p>
      )}
      <p aria-live="polite" className="text-center text-xs text-ink-400">
        {hint}
      </p>
    </div>
  );
}
