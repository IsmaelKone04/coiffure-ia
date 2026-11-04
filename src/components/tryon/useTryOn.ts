"use client";

import { useEffect, useRef, useState } from "react";
import { canvasToBlob, loadWorkCanvas } from "@/lib/image";
import { getGarment } from "@/lib/garments";
import { garmentImage } from "@/lib/garmentImage";
import { requestTryOn, TRYON_SLOTS } from "@/lib/tryon";
import type {
  GarmentChoice,
  GarmentColor,
  GarmentSlot,
  ImportedImage,
  Outfit,
  TryOnStatus,
} from "@/types/tryon";

/** Redresse (EXIF), réduit et aplatit sur fond blanc : un PNG détouré ne doit pas devenir noir une fois en JPEG. */
async function normalize(file: File): Promise<Blob> {
  const source = await loadWorkCanvas(file);
  const flat = document.createElement("canvas");
  flat.width = source.width;
  flat.height = source.height;
  const ctx = flat.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D indisponible sur cet appareil.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, flat.width, flat.height);
  ctx.drawImage(source, 0, 0);
  return canvasToBlob(flat, "image/jpeg", 0.9);
}

export function useTryOn() {
  const [person, setPerson] = useState<ImportedImage | null>(null);
  const [outfit, setOutfit] = useState<Outfit>({});
  const [activeSlot, setActiveSlot] = useState<GarmentSlot>("haut");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [status, setStatus] = useState<TryOnStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  // Toutes les URL d'aperçu créées : on les libère au remplacement et au départ de la page.
  const urls = useRef(new Set<string>());
  // Numéro de la génération courante : un résultat arrivé après un changement de tenue est ignoré.
  const run = useRef(0);
  // Requête en cours : on l'interrompt si la tenue change, si l'utilisateur annule ou s'il quitte la page.
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    const live = urls.current;
    return () => {
      pending.current?.abort();
      live.forEach((u) => URL.revokeObjectURL(u));
      live.clear();
    };
  }, []);

  const track = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    urls.current.add(url);
    return url;
  };
  const release = (url: string | null | undefined) => {
    if (url && urls.current.delete(url)) URL.revokeObjectURL(url);
  };

  async function importFile(file: File): Promise<ImportedImage | null> {
    setImporting(true);
    setImportError(null);
    try {
      const blob = await normalize(file);
      return { blob, url: track(blob) };
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Impossible de lire cette image.");
      return null;
    } finally {
      setImporting(false);
    }
  }

  // Changer la photo ou la tenue rend l'ancien résultat trompeur : on l'efface.
  function clearResult() {
    run.current += 1;
    pending.current?.abort();
    release(result);
    setResult(null);
    setStatus("idle");
    setError(null);
  }

  async function setPersonFile(file: File) {
    const image = await importFile(file);
    if (!image) return;
    release(person?.url);
    setPerson(image);
    clearResult();
  }

  function putGarment(choice: GarmentChoice) {
    release(outfit[choice.slot]?.upload?.url);
    setOutfit({ ...outfit, [choice.slot]: choice });
    clearResult();
  }

  function chooseTemplate(slot: GarmentSlot, templateId: string) {
    const template = getGarment(templateId);
    if (template) putGarment({ slot, templateId, upload: null, color: template.defaultColor });
  }

  async function uploadGarment(slot: GarmentSlot, file: File) {
    const image = await importFile(file);
    // Photo importée : on part de sa couleur d'origine (`color: null`).
    if (image) putGarment({ slot, templateId: null, upload: image, color: null });
  }

  function setColor(slot: GarmentSlot, color: GarmentColor | null) {
    const current = outfit[slot];
    if (!current) return;
    setOutfit({ ...outfit, [slot]: { ...current, color } });
    clearResult();
  }

  function removeGarment(slot: GarmentSlot) {
    release(outfit[slot]?.upload?.url);
    const next = { ...outfit };
    delete next[slot];
    setOutfit(next);
    clearResult();
  }

  // Pièces que le moteur sait habiller, dans l'ordre où on les applique.
  const pieces = TRYON_SLOTS.flatMap((slot) => outfit[slot] ?? []);
  const garmentCount = pieces.length;

  async function generate() {
    if (!person || garmentCount === 0) return;
    const mine = ++run.current;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setStatus("generating");
    setError(null);
    try {
      // Une passe par pièce : la photo habillée par la première sert de point de départ à la suivante.
      let current = person.blob;
      for (const choice of pieces) {
        const image = await garmentImage(choice);
        current = await requestTryOn({
          person: current,
          garment: { slot: choice.slot, templateId: choice.templateId, image },
          signal: controller.signal,
        });
      }
      if (mine !== run.current) return;
      release(result);
      setResult(track(current));
      setStatus("done");
    } catch (err) {
      if (mine !== run.current) return;
      setError(err instanceof Error ? err.message : "L'essayage a échoué. Réessayez.");
      setStatus("error");
    }
  }

  function cancel() {
    run.current += 1;
    pending.current?.abort();
    setStatus("idle");
  }

  return {
    person,
    outfit,
    activeSlot,
    importing,
    importError,
    status,
    error,
    result,
    garmentCount,
    selectSlot: setActiveSlot,
    setPersonFile,
    chooseTemplate,
    uploadGarment,
    setColor,
    removeGarment,
    generate,
    cancel,
  };
}
