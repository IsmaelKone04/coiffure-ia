"use client";

import type { ChangeEvent, ReactNode } from "react";

interface FilePickerProps {
  /** Doit retourner une promesse tant que le fichier est en cours de lecture. */
  onFile: (file: File) => void | Promise<void>;
  /** `environment` ouvre directement l'appareil photo arrière sur mobile. */
  capture?: "environment" | "user";
  disabled?: boolean;
  className?: string;
  /** Nom lu par les lecteurs d'écran quand le contenu n'est qu'une icône. */
  label?: string;
  children: ReactNode;
}

/** Bouton qui ouvre la galerie (ou l'appareil photo) : un <label> sur un <input type=file> masqué, sans JavaScript d'ouverture. */
export function FilePicker({ onFile, capture, disabled, className, label, children }: FilePickerProps) {
  async function handle(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      await onFile(file);
    } finally {
      // Vider la valeur est nécessaire pour pouvoir re-choisir le même fichier, mais seulement une fois l'image lue :
      // le fichier est lié à l'input, et certains navigateurs le rendent vide (0 octet) si on le vide trop tôt.
      input.value = "";
    }
  }

  return (
    <label
      className={`${className ?? ""} cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-400 aria-disabled:pointer-events-none aria-disabled:opacity-50`}
      aria-disabled={disabled || undefined}
    >
      {children}
      <input
        type="file"
        accept="image/*"
        capture={capture}
        disabled={disabled}
        onChange={handle}
        aria-label={label}
        className="sr-only"
      />
    </label>
  );
}
