"use client";

import { Check, Search, Star, X } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { useStudio } from "@/context/StudioContext";
import { useFavorites } from "@/lib/favorites";
import { CATEGORY_FILTERS, HAIRSTYLES } from "@/lib/hairstyles";
import type { HairCategory } from "@/types/studio";
import { HairPreview } from "./HairPreview";

type Filter = HairCategory | "tous" | "favoris";

/** Minuscules sans accents : « Carré » doit se trouver en tapant « carre ». */
const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function StyleCarousel() {
  const { selectedStyleId, selectStyle } = useStudio();
  const [filter, setFilter] = useState<Filter>("tous");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const { favorites, toggle } = useFavorites();
  const list = useRef<HTMLUListElement>(null);

  const needle = normalize(query);
  const styles = HAIRSTYLES.filter((s) => {
    if (filter === "favoris" ? !favorites.includes(s.id) : filter !== "tous" && s.category !== filter) return false;
    return !needle || normalize(`${s.label} ${s.category}`).includes(needle);
  });

  function handleSelect(id: string, el: HTMLButtonElement) {
    selectStyle(id);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", inline: "center", block: "nearest" });
  }

  // Flèches / Début / Fin : déplacent le focus d'une coupe à l'autre.
  function handleKeyDown(e: KeyboardEvent<HTMLUListElement>) {
    const buttons = Array.from(list.current?.querySelectorAll<HTMLButtonElement>("button[data-style]") ?? []);
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    const target =
      e.key === "ArrowRight" ? index + 1 : e.key === "ArrowLeft" ? index - 1 : e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : null;
    if (target === null) return;
    e.preventDefault();
    const next = buttons[Math.min(buttons.length - 1, Math.max(0, target))];
    next.focus();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    next.scrollIntoView({ behavior: reduce ? "auto" : "smooth", inline: "center", block: "nearest" });
  }

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Filtrer les coiffures" className="no-scrollbar flex gap-2 overflow-x-auto px-4">
        {CATEGORY_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
            className="tap shrink-0 rounded-full px-4 py-1.5 text-sm font-medium text-ink-400 aria-pressed:bg-ink-200 aria-pressed:text-ink-950"
          >
            {f.label}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={filter === "favoris"}
          onClick={() => setFilter("favoris")}
          className="tap flex shrink-0 items-center gap-1 rounded-full px-4 py-1.5 text-sm font-medium text-ink-400 aria-pressed:bg-ink-200 aria-pressed:text-ink-950"
        >
          <Star className="size-3.5" aria-hidden />
          Favoris
        </button>
        <button
          type="button"
          aria-pressed={searching}
          aria-label="Rechercher une coiffure"
          onClick={() => {
            setSearching((v) => !v);
            setQuery("");
          }}
          className="tap grid size-9 shrink-0 place-items-center rounded-full text-ink-400 aria-pressed:bg-ink-200 aria-pressed:text-ink-950"
        >
          <Search className="size-4" aria-hidden />
        </button>
      </div>

      {searching && (
        <div className="relative px-4">
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nom de la coupe…"
            aria-label="Rechercher une coiffure"
            className="h-10 w-full rounded-xl bg-ink-800 px-3 pr-10 text-sm text-white placeholder:text-ink-400"
          />
          {query && (
            <button
              type="button"
              aria-label="Effacer la recherche"
              onClick={() => setQuery("")}
              className="tap absolute top-0 right-4 grid size-10 place-items-center text-ink-400"
            >
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>
      )}

      {styles.length === 0 && (
        <p role="status" className="px-4 py-6 text-center text-sm text-ink-400">
          {filter === "favoris" && !needle ? "Touchez l'étoile d'une coupe pour l'ajouter ici." : "Aucune coupe ne correspond."}
        </p>
      )}

      <ul
        ref={list}
        aria-label="Coiffures"
        onKeyDown={handleKeyDown}
        className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pt-1 pb-1"
      >
        {styles.map((style) => {
          const selected = style.id === selectedStyleId;
          const favorite = favorites.includes(style.id);
          return (
            <li key={style.id} className="relative snap-start">
              <button
                type="button"
                data-style=""
                aria-pressed={selected}
                onClick={(e) => handleSelect(style.id, e.currentTarget)}
                className="tap group flex w-24 flex-col gap-2 text-left"
              >
                <span
                  className="relative block aspect-square w-full overflow-hidden rounded-2xl ring-2 ring-transparent ring-offset-2 ring-offset-ink-900 transition-shadow group-aria-pressed:ring-brand-400"
                >
                  <HairPreview styleId={style.id} colors={style.swatch} className="size-full" />
                  {selected && (
                    <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-brand-400 text-ink-950">
                      <Check className="size-3.5" strokeWidth={3} aria-hidden />
                    </span>
                  )}
                </span>
                <span className="line-clamp-2 text-xs leading-tight font-medium text-ink-400 group-aria-pressed:text-white">
                  {style.label}
                </span>
              </button>
              {/* Frère du bouton de sélection (et non enfant) : un bouton ne peut pas en contenir un autre. */}
              <button
                type="button"
                aria-pressed={favorite}
                aria-label={favorite ? `Retirer ${style.label} des favoris` : `Ajouter ${style.label} aux favoris`}
                onClick={() => toggle(style.id)}
                className="tap absolute top-0 left-0 grid size-9 place-items-center text-white/80 aria-pressed:text-brand-300"
              >
                <Star className="size-4 drop-shadow-[0_0_2px_rgb(0_0_0/0.7)] [[aria-pressed=true]>&]:fill-current" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
