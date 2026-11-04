"use client";

import { Camera, ImagePlus, Loader2, RefreshCw } from "lucide-react";
import type { ImportedImage } from "@/types/tryon";
import { FilePicker } from "./FilePicker";

interface PersonPhotoProps {
  person: ImportedImage | null;
  importing: boolean;
  onFile: (file: File) => void | Promise<void>;
}

const primary =
  "tap flex items-center justify-center gap-2 rounded-2xl bg-brand-500 py-3.5 text-sm font-medium text-ink-950 hover:bg-brand-400";
const secondary =
  "tap flex items-center justify-center gap-2 rounded-2xl bg-ink-800 py-3.5 text-sm font-medium text-ink-200 hover:bg-ink-700";

export function PersonPhoto({ person, importing, onFile }: PersonPhotoProps) {
  return (
    <div className="space-y-3">
      <div className="relative mx-auto aspect-3/4 w-full max-w-xs overflow-hidden rounded-[2rem] bg-ink-900 ring-1 ring-ink-800">
        {person ? (
          <>
            {/* Object URL local : next/image n'apporte rien ici (pas d'optimisation possible sur un blob:). */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={person.url} alt="Votre photo en pied" className="size-full object-contain" decoding="async" />
            <FilePicker
              onFile={onFile}
              disabled={importing}
              label="Changer de photo"
              className="tap absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-ink-950/60 text-white backdrop-blur hover:bg-ink-950/80"
            >
              <RefreshCw className="size-5" aria-hidden />
            </FilePicker>
          </>
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-5 p-6 text-center">
            <svg viewBox="0 0 60 120" aria-hidden className="h-40 text-ink-700">
              <g fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round">
                <circle cx="30" cy="14" r="10" />
                <path d="M18 32 H42 L48 74 H40 L38 116 H31 V80 H29 V116 H22 L20 74 H12Z" />
              </g>
            </svg>
            <div className="space-y-1">
              <p className="text-base font-medium text-white">Une photo de la tête aux pieds</p>
              <p className="text-sm text-ink-400">De face, bien droit, fond dégagé, bonne lumière.</p>
            </div>
          </div>
        )}

        {importing && (
          <div role="status" className="absolute inset-0 grid place-items-center bg-ink-950/60 backdrop-blur-sm">
            <Loader2 className="size-8 animate-spin text-brand-300" aria-hidden />
            <span className="sr-only">Chargement de la photo</span>
          </div>
        )}
      </div>

      {!person && (
        <div className="mx-auto grid max-w-xs grid-cols-2 gap-3">
          <FilePicker onFile={onFile} capture="environment" disabled={importing} className={primary}>
            <Camera className="size-5" aria-hidden />
            Prendre
          </FilePicker>
          <FilePicker onFile={onFile} disabled={importing} className={secondary}>
            <ImagePlus className="size-5" aria-hidden />
            Galerie
          </FilePicker>
        </div>
      )}

    </div>
  );
}
