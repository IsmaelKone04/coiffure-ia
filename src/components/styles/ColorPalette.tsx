"use client";

import { Check } from "lucide-react";
import { useStudio } from "@/context/StudioContext";
import { DEFAULT_COLOR_ID, getHairColor, HAIR_COLORS } from "@/lib/hairColors";

/** Pastille « selon la coupe » : un arc-en-ciel plutôt qu'une couleur, car elle n'impose rien. */
const AUTO_BACKGROUND = "conic-gradient(#e66fa8, #d9b46a, #4a3123, #2f5fd0, #7b45c9, #e66fa8)";

export function ColorPalette() {
  const { colorId, selectColor } = useStudio();
  const current = getHairColor(colorId);

  return (
    <div className="space-y-1.5">
      <p className="px-4 text-xs font-medium text-ink-400">
        Couleur : <span className="text-ink-200">{current?.label ?? "Selon la coupe"}</span>
      </p>
      <ul aria-label="Couleur des cheveux" className="no-scrollbar flex gap-1 overflow-x-auto px-3">
        {HAIR_COLORS.map((color) => {
          const selected = color.id === colorId;
          return (
            <li key={color.id} className="shrink-0">
              <button
                type="button"
                aria-pressed={selected}
                aria-label={color.label}
                onClick={() => selectColor(color.id)}
                className="tap grid size-10 place-items-center rounded-full"
              >
                <span
                  className="grid size-7 place-items-center rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.25)] ring-2 ring-transparent ring-offset-2 ring-offset-ink-900 transition-shadow [[aria-pressed=true]>&]:ring-brand-400"
                  style={{ background: color.id === DEFAULT_COLOR_ID ? AUTO_BACKGROUND : color.hex }}
                >
                  {selected && (
                    <Check
                      className="size-4 text-white drop-shadow-[0_0_2px_rgb(0_0_0/0.8)]"
                      strokeWidth={3}
                      aria-hidden
                    />
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
