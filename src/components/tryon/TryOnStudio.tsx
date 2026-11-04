"use client";

import { Download, Info, Loader2, Sparkles } from "lucide-react";
import { useEffect, useRef, type ReactNode, type Ref } from "react";
import { TRYON_ENGINE_CONNECTED } from "@/lib/tryon";
import { OutfitBuilder } from "./OutfitBuilder";
import { PersonPhoto } from "./PersonPhoto";
import { useTryOn } from "./useTryOn";

function Section({
  step,
  title,
  children,
  sectionRef,
}: {
  step: number;
  title: string;
  children: ReactNode;
  sectionRef?: Ref<HTMLElement>;
}) {
  return (
    <section ref={sectionRef} aria-label={title} className="scroll-mt-20 space-y-4">
      <h2 className="flex items-center gap-2.5 text-base font-semibold text-white">
        <span className="grid size-6 place-items-center rounded-full bg-ink-800 text-xs text-brand-300">{step}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function TryOnStudio() {
  const t = useTryOn();
  const generating = t.status === "generating";
  const ready = Boolean(t.person) && t.garmentCount > 0;
  const resultRef = useRef<HTMLElement>(null);

  // Sur mobile le résultat apparaît sous l'écran : on y amène l'utilisateur.
  useEffect(() => {
    if (t.result) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [t.result]);

  const hint = !t.person
    ? "Commencez par votre photo en pied"
    : t.garmentCount === 0
      ? "Choisissez un haut (T-shirt, chemise…)"
      : `${t.garmentCount} pièce${t.garmentCount > 1 ? "s" : ""} dans la tenue`;


  return (
    <>
      <div className="space-y-8 px-4 pb-6">
        <div role="note" className="flex gap-3 rounded-2xl border border-ink-700 bg-ink-900 p-4 text-sm text-ink-200">
          <Info className="mt-0.5 size-5 shrink-0 text-brand-300" aria-hidden />
          {TRYON_ENGINE_CONNECTED ? (
            <p>
              <span className="font-medium text-white">Essayage par IA.</span> Pour l&apos;instant, l&apos;IA habille les{" "}
              <span className="font-medium text-white">hauts</span> (T-shirt, chemise, polo, sweat). Chapeaux, bas et
              chaussures arrivent ensuite. Comptez 20 à 40 secondes.
            </p>
          ) : (
            <p>
              <span className="font-medium text-white">Aperçu de l&apos;interface.</span> Le moteur d&apos;IA n&apos;est
              pas branché : aucune image n&apos;est générée pour l&apos;instant.
            </p>
          )}
        </div>

        <Section step={1} title="Votre photo">
          <PersonPhoto person={t.person} importing={t.importing} onFile={t.setPersonFile} />
        </Section>

        <Section step={2} title="Votre tenue">
          <OutfitBuilder
            outfit={t.outfit}
            activeSlot={t.activeSlot}
            importing={t.importing}
            onSelectSlot={t.selectSlot}
            onChooseTemplate={t.chooseTemplate}
            onUpload={t.uploadGarment}
            onColor={t.setColor}
            onRemove={t.removeGarment}
          />
        </Section>

        {t.result && (
          <Section step={3} title="Résultat" sectionRef={resultRef}>
            <div className="relative mx-auto aspect-3/4 w-full max-w-xs overflow-hidden rounded-[2rem] bg-ink-900 ring-1 ring-ink-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={t.result} alt="Votre photo avec la tenue choisie" className="size-full object-contain" />
              <a
                href={t.result}
                download="coiffureia-tenue.jpg"
                aria-label="Télécharger l'image"
                className="tap absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-ink-950/60 text-white backdrop-blur hover:bg-ink-950/80"
              >
                <Download className="size-5" aria-hidden />
              </a>
            </div>
          </Section>
        )}
      </div>

      <div className="sticky bottom-0 z-10 border-t border-ink-800 bg-ink-950/90 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
        <button
          type="button"
          disabled={!ready || generating}
          onClick={t.generate}
          className="tap flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-linear-to-r from-brand-400 to-brand-600 text-base font-semibold text-ink-950 shadow-lg shadow-brand-600/25 disabled:from-ink-800 disabled:to-ink-800 disabled:text-ink-400 disabled:shadow-none"
        >
          {generating ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Sparkles className="size-5" aria-hidden />}
          {generating ? "Génération…" : "Essayer cette tenue"}
        </button>
        {generating && (
          <div className="mt-2 flex items-center justify-center gap-3 text-xs text-ink-300">
            <span role="status">Création de votre tenue… 20 à 40 secondes.</span>
            <button type="button" onClick={t.cancel} className="tap rounded-full bg-ink-800 px-3 py-1 font-medium text-ink-200 hover:bg-ink-700">
              Annuler
            </button>
          </div>
        )}
        {(t.error || t.importError) && !generating && (
          <p role="alert" className="mt-2 text-center text-sm text-brand-300">
            {t.error ?? t.importError}
          </p>
        )}
        {!generating && (
          <p aria-live="polite" className="mt-2 text-center text-xs text-ink-400">
            {hint}
          </p>
        )}
      </div>
    </>
  );
}
