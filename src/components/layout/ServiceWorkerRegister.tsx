"use client";

import { useEffect } from "react";

/** Enregistre le service worker en production seulement : en développement, il mettrait en cache des fichiers qui changent sans cesse. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((err) => {
        console.warn("Service worker non enregistré :", err);
      });
    };
    // Après le chargement : l'enregistrement ne doit pas concurrencer l'affichage de la page.
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
