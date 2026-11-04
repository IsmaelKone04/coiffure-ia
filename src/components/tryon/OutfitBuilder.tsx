"use client";

import { Check, Clock, Plus, Trash2, Upload } from "lucide-react";
import { garmentsFor, SLOTS } from "@/lib/garments";
import { isTryOnSlot } from "@/lib/tryon";
import type { GarmentColor, GarmentSlot, Outfit } from "@/types/tryon";
import { ColorPicker } from "./ColorPicker";
import { FilePicker } from "./FilePicker";
import { GarmentThumb } from "./GarmentThumb";

interface OutfitBuilderProps {
  outfit: Outfit;
  activeSlot: GarmentSlot;
  importing: boolean;
  onSelectSlot: (slot: GarmentSlot) => void;
  onChooseTemplate: (slot: GarmentSlot, templateId: string) => void;
  onUpload: (slot: GarmentSlot, file: File) => void | Promise<void>;
  onColor: (slot: GarmentSlot, color: GarmentColor | null) => void;
  onRemove: (slot: GarmentSlot) => void;
}

const ring =
  "ring-2 ring-transparent ring-offset-2 ring-offset-ink-950 transition-shadow group-aria-pressed:ring-brand-400";

export function OutfitBuilder({
  outfit,
  activeSlot,
  importing,
  onSelectSlot,
  onChooseTemplate,
  onUpload,
  onColor,
  onRemove,
}: OutfitBuilderProps) {
  const slot = SLOTS.find((s) => s.value === activeSlot) ?? SLOTS[0];
  const choice = outfit[activeSlot];
  const templates = garmentsFor(activeSlot);

  return (
    <div className="space-y-5">
      {/* La tenue d'un coup d'œil : un emplacement par pièce, touchez-le pour le modifier. */}
      <div role="tablist" aria-label="Pièces de la tenue" className="grid grid-cols-4 gap-3">
        {SLOTS.map((s) => {
          const current = outfit[s.value];
          const active = s.value === activeSlot;
          return (
            <button
              key={s.value}
              type="button"
              role="tab"
              id={`slot-${s.value}`}
              aria-selected={active}
              aria-controls="slot-panel"
              onClick={() => onSelectSlot(s.value)}
              className="tap group flex flex-col items-center gap-2"
            >
              <span
                className={`relative block aspect-square w-full overflow-hidden rounded-2xl bg-ink-900 ring-2 ring-offset-2 ring-offset-ink-950 transition-shadow ${
                  active ? "ring-brand-400" : "ring-transparent"
                }`}
              >
                {current ? (
                  <GarmentThumb source={{ choice: current }} className="size-full" />
                ) : (
                  <span className="grid size-full place-items-center text-ink-700">
                    <Plus className="size-6" aria-hidden />
                  </span>
                )}
              </span>
              <span className={`text-xs font-medium ${active ? "text-white" : "text-ink-400"}`}>{s.label}</span>
              {!isTryOnSlot(s.value) && <span className="-mt-1.5 text-[0.65rem] text-ink-500">Bientôt</span>}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id="slot-panel" aria-labelledby={`slot-${activeSlot}`} className="space-y-5">
        {!isTryOnSlot(activeSlot) ? (
          <div className="flex gap-3 rounded-2xl border border-ink-800 bg-ink-900 p-4 text-sm text-ink-300">
            <Clock className="mt-0.5 size-5 shrink-0 text-ink-500" aria-hidden />
            <p>
              <span className="font-medium text-white">Bientôt disponible.</span> Le moteur d&apos;IA actuel habille
              uniquement les hauts (T-shirt, chemise, polo, sweat). Les autres pièces arriveront avec un moteur adapté.
            </p>
          </div>
        ) : (
          <>
            <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 py-1">
              <li className="snap-start">
                <FilePicker
                  onFile={(file) => onUpload(activeSlot, file)}
                  disabled={importing}
                  className="tap flex w-24 flex-col gap-2 text-left"
                >
                  <span className="grid aspect-square w-full place-items-center rounded-2xl border-2 border-dashed border-ink-700 text-brand-300">
                    <Upload className="size-6" aria-hidden />
                  </span>
                  <span className="text-xs leading-tight font-medium text-ink-200">Importer ma photo</span>
                </FilePicker>
              </li>

              {choice?.upload && (
                <li className="snap-start">
                  <span className="flex w-24 flex-col gap-2">
                    <span className={`relative block aspect-square w-full overflow-hidden rounded-2xl ${ring} ring-brand-400`}>
                      <GarmentThumb source={{ choice }} className="size-full" />
                      <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-brand-400 text-ink-950">
                        <Check className="size-3.5" strokeWidth={3} aria-hidden />
                      </span>
                    </span>
                    <span className="text-xs leading-tight font-medium text-white">Ma photo</span>
                  </span>
                </li>
              )}

              {templates.map((t) => {
                const selected = choice?.templateId === t.id;
                return (
                  <li key={t.id} className="snap-start">
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onChooseTemplate(activeSlot, t.id)}
                      className="tap group flex w-24 flex-col gap-2 text-left"
                    >
                      <span className={`relative block aspect-square w-full overflow-hidden rounded-2xl ${ring}`}>
                        <GarmentThumb source={selected && choice ? { choice } : { template: t }} className="size-full" />
                        {selected && (
                          <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-brand-400 text-ink-950">
                            <Check className="size-3.5" strokeWidth={3} aria-hidden />
                          </span>
                        )}
                      </span>
                      <span className="line-clamp-2 text-xs leading-tight font-medium text-ink-400 group-aria-pressed:text-white">
                        {t.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {choice ? (
              <div className="space-y-4">
                <ColorPicker
                  value={choice.color}
                  allowOriginal={Boolean(choice.upload)}
                  onChange={(color) => onColor(activeSlot, color)}
                />
                <button
                  type="button"
                  onClick={() => onRemove(activeSlot)}
                  className="tap inline-flex items-center gap-2 rounded-full bg-ink-800 px-4 py-2 text-sm font-medium text-ink-200 hover:bg-ink-700"
                >
                  <Trash2 className="size-4" aria-hidden />
                  Retirer : {slot.label.toLowerCase()}
                </button>
              </div>
            ) : (
              <p className="text-sm text-ink-400">
                {slot.hint} Pour de meilleurs résultats, importez un vêtement photographié à plat, sur fond uni.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
