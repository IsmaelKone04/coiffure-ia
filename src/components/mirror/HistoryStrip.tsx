"use client";

import { useStudio } from "@/context/StudioContext";
import { getHairColor } from "@/lib/hairColors";
import { getHairstyle } from "@/lib/hairstyles";

/** Miniatures des coupes déjà essayées pendant la session : un appui réaffiche le résultat. */
export function HistoryStrip() {
  const { history, result, selectResult } = useStudio();
  if (history.length < 2) return null;

  return (
    <ul
      aria-label="Coupes déjà essayées"
      className="no-scrollbar absolute bottom-16 left-1/2 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 gap-1.5 overflow-x-auto rounded-2xl bg-ink-950/70 p-1.5 backdrop-blur"
    >
      {history.map((item, index) => {
        const active = item.id === result?.id;
        const color = getHairColor(item.colorId);
        const label = `Essai ${index + 1} : ${getHairstyle(item.styleId)?.label ?? "coupe"}${
          color?.prompt ? `, ${color.label.toLowerCase()}` : ""
        }`;
        return (
          <li key={item.id} className="shrink-0">
            <button
              type="button"
              aria-pressed={active}
              aria-label={label}
              title={label}
              onClick={() => selectResult(item.id)}
              className="tap block size-11 overflow-hidden rounded-xl opacity-70 ring-2 ring-transparent aria-pressed:opacity-100 aria-pressed:ring-brand-400"
            >
              {/* Object URL local : next/image n'apporte rien sur un blob:. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.url} alt="" className="size-full object-cover" draggable={false} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
