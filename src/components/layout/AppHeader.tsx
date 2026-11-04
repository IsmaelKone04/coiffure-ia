import { Scissors } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { SiteNav } from "./SiteNav";

/** En-tête commun à toutes les pages : logo, bouton d'action propre à la page (facultatif) et navigation. */
export function AppHeader({ action }: { action?: ReactNode }) {
  return (
    <header className="pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="flex min-h-10 items-center justify-between px-4 pb-3">
        <Link href="/" className="tap flex items-center gap-2" aria-label="CoiffureIA, accueil">
          <span className="grid size-9 place-items-center rounded-xl bg-linear-to-br from-brand-300 to-brand-600 text-ink-950">
            <Scissors className="size-4.5" strokeWidth={2.5} aria-hidden />
          </span>
          <span className="text-lg font-semibold tracking-tight text-white">
            Coiffure<span className="text-brand-400">IA</span>
          </span>
        </Link>
        {action}
      </div>
      <SiteNav />
    </header>
  );
}
