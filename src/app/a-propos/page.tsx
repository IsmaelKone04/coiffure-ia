import { ChevronRight, Mail, MapPin, Phone, Scissors, Shirt } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AppHeader } from "@/components/layout/AppHeader";
import { TRYON_ENABLED } from "@/lib/tryon";

export const metadata: Metadata = {
  title: "À propos",
  description: "Ismaël Koné, développeur et concepteur de CoiffureIA, à Port-Bouët (Abidjan, Côte d'Ivoire).",
};

const PHONES = ["01 43 48 64 21", "07 04 59 66 12", "05 64 11 92 28", "05 85 39 79 22"];
const EMAIL = "ismaelkone171@icloud.com";

const row =
  "tap flex min-h-14 items-center gap-3 rounded-2xl bg-ink-900 px-4 py-3 ring-1 ring-ink-800 hover:bg-ink-800";
const iconBox = "grid size-9 shrink-0 place-items-center rounded-xl bg-ink-800 text-brand-300";

export default function AProposPage() {
  return (
    <div className="mx-auto min-h-dvh max-w-lg pb-[max(2rem,env(safe-area-inset-bottom))]">
      <AppHeader />
      <main className="space-y-8 px-4">
        <section aria-label="Le créateur" className="flex flex-col items-center gap-4 pt-2 text-center">
          <div
            aria-hidden
            className="grid size-24 place-items-center rounded-full bg-linear-to-br from-brand-300 to-brand-600 text-3xl font-semibold tracking-tight text-ink-950 shadow-lg shadow-brand-600/25"
          >
            IK
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight text-white">Ismaël Koné</h1>
            <p className="inline-block rounded-full bg-ink-800 px-3 py-1 text-sm font-medium text-brand-300">
              Développeur &amp; Concepteur de la plateforme
            </p>
            <p className="flex items-start justify-center gap-1.5 text-sm text-ink-400">
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>Commune de Port-Bouët, Abidjan, Côte d&apos;Ivoire</span>
            </p>
          </div>
        </section>

        <section aria-labelledby="contact" className="space-y-3">
          <h2 id="contact" className="text-sm font-semibold tracking-wide text-ink-400 uppercase">
            Contact
          </h2>
          <ul className="space-y-2">
            {PHONES.map((phone) => (
              <li key={phone}>
                <a href={`tel:+225${phone.replaceAll(" ", "")}`} className={row}>
                  <span className={iconBox}>
                    <Phone className="size-4.5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-medium text-white tabular-nums">+225 {phone}</span>
                    <span className="block text-xs text-ink-400">Appeler</span>
                  </span>
                </a>
              </li>
            ))}
            <li>
              <a href={`mailto:${EMAIL}`} className={row}>
                <span className={iconBox}>
                  <Mail className="size-4.5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-medium text-white">{EMAIL}</span>
                  <span className="block text-xs text-ink-400">Écrire un e-mail</span>
                </span>
              </a>
            </li>
          </ul>
        </section>

        <section aria-labelledby="plateforme" className="space-y-3">
          <h2 id="plateforme" className="text-sm font-semibold tracking-wide text-ink-400 uppercase">
            La plateforme
          </h2>
          <p className="text-sm leading-relaxed text-ink-200">
            CoiffureIA permet d&apos;essayer une coiffure sur son selfie, avec des styles très présents en Côte d&apos;Ivoire.
          </p>
          <ul className="space-y-2">
            <li>
              <Link href="/" className={row}>
                <span className={iconBox}>
                  <Scissors className="size-4.5" aria-hidden />
                </span>
                <span className="flex-1 text-base font-medium text-white">Essayer une coiffure</span>
                <ChevronRight className="size-5 text-ink-400" aria-hidden />
              </Link>
            </li>
            {TRYON_ENABLED && (
              <li>
                <Link href="/essayage" className={row}>
                  <span className={iconBox}>
                    <Shirt className="size-4.5" aria-hidden />
                  </span>
                  <span className="flex-1 text-base font-medium text-white">Essayer des vêtements</span>
                  <ChevronRight className="size-5 text-ink-400" aria-hidden />
                </Link>
              </li>
            )}
          </ul>
          <p className="text-sm text-ink-400">
            <Link href="/confidentialite" className="text-brand-300 underline underline-offset-2">
              Confidentialité : ce que devient votre photo
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
