"use client";

import { Download, X } from "lucide-react";
import { useEffect, useState } from "react";
import { track } from "@/lib/track";

// Événement non standard (Chrome, Edge, Android) : absent des types DOM.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const DISMISSED_KEY = "coiffureia:install-dismissed";

function wasDismissed() {
  try {
    return localStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

/** Propose d'installer l'appli quand le navigateur le permet ; ne réapparaît pas après un refus. */
export function InstallPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    if (wasDismissed()) return;
    const onPrompt = (e: Event) => {
      e.preventDefault(); // garde l'événement pour l'afficher à notre façon
      setEvent(e as InstallEvent);
    };
    const onInstalled = () => {
      track("install_app");
      setEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!event) return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      /* stockage indisponible : la bannière reviendra à la prochaine visite */
    }
    setEvent(null);
  }

  async function install() {
    if (!event) return;
    await event.prompt();
    await event.userChoice.catch(() => undefined);
    setEvent(null);
  }

  return (
    <div
      role="region"
      aria-label="Installer l'application"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink-800 p-3 shadow-lg ring-1 ring-ink-700"
    >
      <p className="flex-1 text-sm text-ink-200">Installez CoiffureIA sur votre écran d&apos;accueil pour l&apos;ouvrir en un geste.</p>
      <button
        type="button"
        onClick={install}
        className="tap flex items-center gap-1.5 rounded-xl bg-brand-500 px-3 py-2 text-sm font-medium text-ink-950 hover:bg-brand-400"
      >
        <Download className="size-4" aria-hidden />
        Installer
      </button>
      <button type="button" onClick={dismiss} aria-label="Plus tard" className="tap grid size-9 place-items-center rounded-full text-ink-400 hover:text-white">
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
