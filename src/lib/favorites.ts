"use client";

import { useCallback, useSyncExternalStore } from "react";

const KEY = "coiffureia:favorites";
const listeners = new Set<() => void>();
const EMPTY: readonly string[] = [];

// useSyncExternalStore exige un instantané stable : on ne reconstruit le tableau que si le texte stocké a changé.
let cachedRaw: string | null = null;
let cachedList: readonly string[] = EMPTY;

function read(): readonly string[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === cachedRaw) return cachedList;
    cachedRaw = raw;
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cachedList = Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : EMPTY;
  } catch {
    // Stockage indisponible (navigation privée, quota) : pas de favoris, l'appli reste utilisable.
    cachedList = EMPTY;
  }
  return cachedList;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Ajoute ou retire un identifiant de la liste (fonction pure, testée). */
export function toggleId(list: readonly string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

/** Coupes favorites, gardées dans le navigateur (jamais envoyées au serveur). */
export function useFavorites() {
  const favorites = useSyncExternalStore(subscribe, read, () => EMPTY);
  const toggle = useCallback((id: string) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(toggleId(read(), id)));
    } catch {
      return;
    }
    listeners.forEach((l) => l());
  }, []);
  return { favorites, toggle };
}
