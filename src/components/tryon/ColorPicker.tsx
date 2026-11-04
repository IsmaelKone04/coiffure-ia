"use client";

import { Check } from "lucide-react";
import { COLORS } from "@/lib/garments";
import type { GarmentColor } from "@/types/tryon";

interface ColorPickerProps {
  value: GarmentColor | null;
  /** Une photo a une couleur d'origine à conserver ; un dessin du catalogue n'en a pas. */
  allowOriginal: boolean;
  onChange: (color: GarmentColor | null) => void;
}

const swatch =
  "tap relative grid size-9 shrink-0 place-items-center rounded-full ring-1 ring-white/15 ring-offset-2 ring-offset-ink-950 aria-pressed:ring-2 aria-pressed:ring-white";

/** Pastille claire : la coche doit rester lisible sur blanc comme sur noir. */
function isLight(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return r * 0.299 + g * 0.587 + b * 0.114 > 150;
}

export function ColorPicker({ value, allowOriginal, onChange }: ColorPickerProps) {
  const custom = value !== null && !COLORS.some((c) => c.hex === value.hex);

  return (
    <div className="space-y-2.5">
      <p className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-white">Couleur</span>
        <span className="text-ink-400">{value ? value.label : "Couleur d'origine"}</span>
      </p>

      <div role="group" aria-label="Couleur du vêtement" className="flex flex-wrap gap-x-2.5 gap-y-3 p-1">
        {allowOriginal && (
          <button
            type="button"
            aria-pressed={value === null}
            aria-label="Couleur d'origine"
            title="Couleur d'origine"
            onClick={() => onChange(null)}
            className={`${swatch} bg-linear-to-br from-ink-700 to-ink-800 text-[10px] font-semibold text-ink-200`}
          >
            {value === null ? <Check className="size-4" strokeWidth={3} aria-hidden /> : "Orig."}
          </button>
        )}

        {COLORS.map((c) => {
          const selected = value?.hex === c.hex;
          return (
            <button
              key={c.hex}
              type="button"
              aria-pressed={selected}
              aria-label={c.label}
              title={c.label}
              onClick={() => onChange(c)}
              style={{ backgroundColor: c.hex }}
              className={swatch}
            >
              {selected && (
                <Check
                  className={`size-4 ${isLight(c.hex) ? "text-ink-950" : "text-white"}`}
                  strokeWidth={3}
                  aria-hidden
                />
              )}
            </button>
          );
        })}

        {/* Couleur libre : le sélecteur natif du téléphone s'ouvre au toucher. */}
        <label
          title="Couleur personnalisée"
          aria-pressed={custom || undefined}
          style={custom ? { backgroundColor: value.hex } : undefined}
          className={`${swatch} cursor-pointer focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-brand-400 ${
            custom ? "" : "bg-[conic-gradient(red,yellow,lime,aqua,blue,magenta,red)]"
          }`}
        >
          {custom && <Check className={`size-4 ${isLight(value.hex) ? "text-ink-950" : "text-white"}`} strokeWidth={3} aria-hidden />}
          <input
            type="color"
            aria-label="Couleur personnalisée"
            value={value?.hex ?? "#808080"}
            onChange={(e) => onChange({ hex: e.target.value, label: "Personnalisée" })}
            className="sr-only"
          />
        </label>
      </div>
    </div>
  );
}
