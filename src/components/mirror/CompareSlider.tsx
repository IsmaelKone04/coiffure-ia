"use client";

import { MoveHorizontal } from "lucide-react";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

interface CompareSliderProps {
  before: string;
  after: string;
  beforeAlt: string;
  afterAlt: string;
}

const STEP = 5;
const clamp = (value: number) => Math.min(100, Math.max(0, value));

/** Curseur Avant/Après : l'image d'origine à gauche de la poignée, le résultat à droite. Souris, doigt et clavier. */
export function CompareSlider({ before, after, beforeAlt, afterAlt }: CompareSliderProps) {
  const [position, setPosition] = useState(50);
  const box = useRef<HTMLDivElement>(null);

  function moveTo(clientX: number) {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    setPosition(clamp(((clientX - rect.left) / rect.width) * 100));
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    moveTo(e.clientX);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) moveTo(e.clientX);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const next: Record<string, number> = {
      ArrowLeft: position - STEP,
      ArrowRight: position + STEP,
      Home: 0,
      End: 100,
    };
    if (!(e.key in next)) return;
    e.preventDefault();
    setPosition(clamp(next[e.key]));
  }

  return (
    <div
      ref={box}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      className="relative size-full cursor-ew-resize touch-none overflow-hidden select-none"
    >
      {/* Object URL locaux : next/image n'apporte rien sur un blob:. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={after} alt={afterAlt} className="absolute inset-0 size-full object-contain" decoding="async" draggable={false} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={before}
        alt={beforeAlt}
        className="absolute inset-0 size-full object-contain"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        decoding="async"
        draggable={false}
      />

      <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-ink-950/70 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
        Avant
      </span>

      <div
        role="slider"
        tabIndex={0}
        aria-label="Comparer avant et après"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(position)}
        aria-valuetext={`${Math.round(position)} % de la photo d'origine visible`}
        onKeyDown={onKeyDown}
        className="absolute inset-y-0 w-11 -translate-x-1/2 outline-none"
        style={{ left: `${position}%` }}
      >
        <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_8px_rgb(0_0_0/0.5)]" />
        <span className="absolute top-1/2 left-1/2 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-ink-950 shadow-lg ring-brand-400 [[role=slider]:focus-visible_&]:ring-4">
          <MoveHorizontal className="size-5" aria-hidden />
        </span>
      </div>
    </div>
  );
}
