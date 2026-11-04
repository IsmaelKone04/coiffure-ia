import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/layout/AppHeader";
import { TryOnStudio } from "@/components/tryon/TryOnStudio";
import { TRYON_ENABLED } from "@/lib/tryon";

export const metadata: Metadata = {
  title: "Essayage de vêtements",
  description: "Essayez un haut sur votre photo en pied, dans la couleur de votre choix.",
};

export default function EssayagePage() {
  if (!TRYON_ENABLED) notFound();
  return (
    <div className="mx-auto min-h-dvh max-w-lg">
      <AppHeader />
      <main>
        <div className="space-y-1 px-4 pb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-white">Essayage de vêtements</h1>
          <p className="text-sm text-ink-400">
            Essayez un haut sur votre photo, dans la couleur de votre choix.
          </p>
        </div>
        <TryOnStudio />
      </main>
    </div>
  );
}
