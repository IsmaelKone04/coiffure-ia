import { AppHeader } from "@/components/layout/AppHeader";
import { ResetPhotoButton } from "@/components/layout/ResetPhotoButton";
import { MirrorStage } from "@/components/mirror/MirrorStage";
import { ColorPalette } from "@/components/styles/ColorPalette";
import { StyleCarousel } from "@/components/styles/StyleCarousel";
import { GenerateBar } from "@/components/ui/GenerateBar";
import { StudioProvider } from "@/context/StudioContext";

export default function Home() {
  return (
    <StudioProvider>
      {/* Mobile : la page défile, pour que la photo garde une vraie hauteur (le stage avait ~140 px et ne montrait qu'une bande du visage). */}
      {/* Grand écran : deux colonnes, sans défilement de page. */}
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col lg:h-dvh lg:max-w-5xl lg:overflow-hidden">
        <AppHeader action={<ResetPhotoButton />} />
        <main className="flex flex-1 flex-col lg:min-h-0 lg:flex-row lg:gap-4 lg:px-4 lg:pb-4">
          <MirrorStage />
          <section
            aria-label="Choix de la coiffure"
            className="rounded-t-[2rem] border-t border-ink-800 bg-ink-900/80 pt-4 backdrop-blur-xl lg:w-[26rem] lg:shrink-0 lg:overflow-y-auto lg:rounded-[2rem] lg:border lg:pb-4"
          >
            <StyleCarousel />
            <div className="pt-2">
              <ColorPalette />
            </div>
            <GenerateBar />
          </section>
        </main>
      </div>
    </StudioProvider>
  );
}
