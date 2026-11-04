"use client";

import { Eraser, Paintbrush, RotateCcw, Undo2 } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useStudio } from "@/context/StudioContext";
import { hairFromAlpha } from "@/lib/segmentation";

type Tool = "add" | "erase";

const MAX_UNDO = 12;
/** Teinte du calque de cheveux ; l'opacité d'affichage vient du CSS pour que le calque reste opaque à la lecture. */
const OVERLAY = "#ff3b6b";

/** Peint le masque binaire en aplat opaque sur le calque (le reste reste transparent). */
function paintHair(canvas: HTMLCanvasElement, hair: Uint8Array) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const image = ctx.createImageData(canvas.width, canvas.height);
  const px = new Uint32Array(image.data.buffer);
  // Little-endian : 0xAABBGGRR → #ff3b6b opaque.
  for (let i = 0; i < hair.length; i++) px[i] = hair[i] ? 0xff6b3bff : 0;
  ctx.putImageData(image, 0, 0);
}

/**
 * Retouche manuelle du masque : on ajoute ou on gomme des cheveux au doigt ou à la souris.
 * Le calque garde la résolution du masque, donc ce qu'on voit est exactement ce qui sera envoyé.
 */
export function MaskEditor({ onClose }: { onClose: () => void }) {
  const { photoUrl, mask, autoHair, maskEdited, applyMaskEdit, resetMaskEdit } = useStudio();
  const photoRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const undoRef = useRef<ImageData[]>([]);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const [tool, setTool] = useState<Tool>("add");
  const [size, setSize] = useState(5); // % de la largeur de l'image
  const [undoCount, setUndoCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const width = mask?.width ?? 0;
  const height = mask?.height ?? 0;
  const initialHair = useRef(mask?.hair ?? null);

  // Photo en fond, aux dimensions du masque ; calque de cheveux initialisé depuis le masque courant.
  useEffect(() => {
    const photo = photoRef.current;
    const overlay = overlayRef.current;
    if (!photo || !overlay || !photoUrl || !initialHair.current) return;
    paintHair(overlay, initialHair.current);
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      photo.getContext("2d")?.drawImage(img, 0, 0, photo.width, photo.height);
    };
    img.src = photoUrl;
    return () => {
      cancelled = true;
    };
  }, [photoUrl]);

  // Échap ferme sans appliquer.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!mask) return null;

  function point(e: PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const scale = Math.min(rect.width / width, rect.height / height);
    const offsetX = (rect.width - width * scale) / 2;
    const offsetY = (rect.height - height * scale) / 2;
    return { x: (e.clientX - rect.left - offsetX) / scale, y: (e.clientY - rect.top - offsetY) / scale };
  }

  function stroke(from: { x: number; y: number }, to: { x: number; y: number }) {
    const ctx = overlayRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.globalCompositeOperation = tool === "add" ? "source-over" : "destination-out";
    ctx.strokeStyle = OVERLAY;
    ctx.fillStyle = OVERLAY;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const diameter = (size / 100) * width;
    ctx.lineWidth = diameter;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    // Un simple clic (from = to) ne dessine rien avec un trait : on pose un disque.
    ctx.beginPath();
    ctx.arc(to.x, to.y, diameter / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function onDown(e: PointerEvent<HTMLCanvasElement>) {
    const overlay = overlayRef.current;
    const ctx = overlay?.getContext("2d");
    if (!overlay || !ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    undoRef.current.push(ctx.getImageData(0, 0, width, height));
    if (undoRef.current.length > MAX_UNDO) undoRef.current.shift();
    setUndoCount(undoRef.current.length);
    const p = point(e);
    lastPoint.current = p;
    stroke(p, p);
  }

  function onMove(e: PointerEvent<HTMLCanvasElement>) {
    if (!lastPoint.current) return;
    const p = point(e);
    stroke(lastPoint.current, p);
    lastPoint.current = p;
  }

  function onUp() {
    lastPoint.current = null;
  }

  function undo() {
    const previous = undoRef.current.pop();
    if (previous) overlayRef.current?.getContext("2d")?.putImageData(previous, 0, 0);
    setUndoCount(undoRef.current.length);
  }

  function restoreAuto() {
    const overlay = overlayRef.current;
    const ctx = overlay?.getContext("2d");
    if (!overlay || !ctx || !autoHair) return;
    undoRef.current.push(ctx.getImageData(0, 0, width, height));
    if (undoRef.current.length > MAX_UNDO) undoRef.current.shift();
    setUndoCount(undoRef.current.length);
    paintHair(overlay, autoHair);
  }

  async function apply() {
    const ctx = overlayRef.current?.getContext("2d");
    if (!ctx) return;
    setBusy(true);
    setError(null);
    try {
      const hair = hairFromAlpha(ctx.getImageData(0, 0, width, height).data);
      // Retour à l'automatique si rien n'a changé par rapport à la détection : pas de masque « retouché » pour rien.
      if (autoHair && hair.length === autoHair.length && hair.every((v, i) => v === autoHair[i])) resetMaskEdit();
      else await applyMaskEdit(hair);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "La retouche n'a pas pu être appliquée.");
    } finally {
      setBusy(false);
    }
  }

  const toolButton =
    "tap flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium text-ink-200 aria-pressed:bg-white aria-pressed:text-ink-950";
  const smallButton =
    "tap grid size-10 place-items-center rounded-full bg-ink-800 text-ink-200 hover:bg-ink-700 disabled:opacity-40";

  return (
    <div role="dialog" aria-label="Retoucher le masque des cheveux" className="fixed inset-0 z-50 flex flex-col bg-ink-900">
      <div className="relative min-h-0 flex-1">
        {/* Les deux calques remplissent la zone et se centrent (object-contain) : le calcul du pointeur tient compte des marges. */}
        <canvas ref={photoRef} width={width} height={height} className="absolute inset-2 size-[calc(100%-1rem)] object-contain" />
        <canvas
          ref={overlayRef}
          width={width}
          height={height}
          aria-label="Zone de retouche : glissez pour peindre"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          className="absolute inset-2 size-[calc(100%-1rem)] cursor-crosshair touch-none object-contain opacity-50"
        />
      </div>

      <div className="space-y-3 p-3">
        {error && (
          <p role="alert" className="text-center text-sm text-brand-300">
            {error}
          </p>
        )}
        <div className="flex items-center justify-center gap-2">
          <div role="group" aria-label="Outil" className="flex gap-1 rounded-full bg-ink-950/70 p-1">
            <button type="button" aria-pressed={tool === "add"} onClick={() => setTool("add")} className={toolButton}>
              <Paintbrush className="size-4" aria-hidden />
              Ajouter
            </button>
            <button type="button" aria-pressed={tool === "erase"} onClick={() => setTool("erase")} className={toolButton}>
              <Eraser className="size-4" aria-hidden />
              Gommer
            </button>
          </div>
          <button type="button" onClick={undo} disabled={undoCount === 0} aria-label="Annuler le dernier trait" className={smallButton}>
            <Undo2 className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={restoreAuto}
            disabled={!autoHair}
            aria-label="Revenir à la détection automatique"
            title={maskEdited ? "Revenir à la détection automatique" : "Recommencer depuis la détection"}
            className={smallButton}
          >
            <RotateCcw className="size-5" aria-hidden />
          </button>
        </div>

        <label className="flex items-center gap-3 px-2 text-xs text-ink-400">
          Taille du pinceau
          <input
            type="range"
            min={1}
            max={15}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="h-6 flex-1 accent-brand-400"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="tap rounded-xl bg-ink-800 py-2.5 text-sm font-medium text-ink-200 hover:bg-ink-700"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={apply}
            disabled={busy}
            className="tap rounded-xl bg-brand-500 py-2.5 text-sm font-medium text-ink-950 hover:bg-brand-400 disabled:opacity-60"
          >
            Appliquer
          </button>
        </div>
      </div>
    </div>
  );
}
