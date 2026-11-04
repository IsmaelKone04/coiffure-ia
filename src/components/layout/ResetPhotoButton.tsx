"use client";

import { RotateCcw } from "lucide-react";
import { useStudio } from "@/context/StudioContext";

/** Bouton « autre photo » de la page coiffures : à placer dans le StudioProvider. */
export function ResetPhotoButton() {
  const { photoUrl, clearPhoto } = useStudio();
  if (!photoUrl) return null;

  return (
    <button
      type="button"
      onClick={clearPhoto}
      aria-label="Recommencer avec une autre photo"
      className="tap grid size-10 place-items-center rounded-full bg-ink-800 text-ink-200 hover:bg-ink-700"
    >
      <RotateCcw className="size-4.5" aria-hidden />
    </button>
  );
}
