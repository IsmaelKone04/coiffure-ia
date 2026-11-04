import type { Metadata } from "next";
import Link from "next/link";
import { AppHeader } from "@/components/layout/AppHeader";

export const metadata: Metadata = {
  title: "Confidentialité",
  description: "Ce que CoiffureIA fait de votre photo : analyse sur votre appareil, génération via Hugging Face ou Cloudflare, rien n'est conservé.",
};

const heading = "text-sm font-semibold tracking-wide text-ink-400 uppercase";
const text = "text-sm leading-relaxed text-ink-200";

export default function ConfidentialitePage() {
  return (
    <div className="mx-auto min-h-dvh max-w-lg pb-[max(2rem,env(safe-area-inset-bottom))]">
      <AppHeader />
      <main className="space-y-8 px-4">
        <div className="space-y-2 pt-2">
          <h1 className="text-2xl font-semibold tracking-tight text-white">Votre photo et vos données</h1>
          <p className={text}>
            Résumé : votre photo n&apos;est jamais enregistrée sur nos serveurs, mais elle est envoyée à un service d&apos;IA tiers pour créer la
            coupe.
          </p>
        </div>

        <section aria-labelledby="local" className="space-y-2">
          <h2 id="local" className={heading}>
            Sur votre appareil
          </h2>
          <p className={text}>
            La détection des cheveux et du visage se fait dans votre navigateur : cette étape n&apos;envoie rien. La photo en cours est gardée dans
            le stockage du navigateur pour survivre à un rechargement de la page, jusqu&apos;à ce que vous la remplaciez ou la retiriez avec le
            bouton de réinitialisation. Vos coiffures favorites sont aussi mémorisées sur l&apos;appareil. L&apos;historique des essais n&apos;existe
            qu&apos;en mémoire, le temps de la visite.
          </p>
        </section>

        <section aria-labelledby="envoi" className="space-y-2">
          <h2 id="envoi" className={heading}>
            Quand vous lancez un essai
          </h2>
          <p className={text}>
            Votre photo (réduite à 1024 px) et le masque des cheveux sont envoyés à notre serveur, qui les transmet à un service d&apos;IA public
            hébergé sur Hugging Face pour générer l&apos;image. Notre serveur ne les écrit nulle part et ne les journalise pas. Hugging Face
            applique ses propres conditions : n&apos;envoyez pas de photo que vous ne voudriez pas voir transiter par ce service, ni de photo
            d&apos;une personne sans son accord.
          </p>
          <p className={text}>
            Quand Hugging Face est indisponible ou que son quota gratuit du jour est épuisé, un second service, Cloudflare Workers AI, peut
            prendre le relais : la photo (alors réduite à 512 px) et le masque lui sont envoyés. Si le premier service a échoué en cours de
            route, un même essai peut donc passer par les deux. Cloudflare applique ses propres conditions, avec les mêmes précautions à prendre.
          </p>
        </section>

        <section aria-labelledby="limite" className="space-y-2">
          <h2 id="limite" className={heading}>
            Limitation des demandes
          </h2>
          <p className={text}>
            Pour éviter les abus, nous comptons les essais par adresse IP sur une fenêtre d&apos;environ une heure. Ce compteur ne contient ni votre
            photo ni aucune autre information.
          </p>
        </section>

        <section aria-labelledby="cache" className="space-y-2">
          <h2 id="cache" className={heading}>
            Mode hors ligne
          </h2>
          <p className={text}>
            L&apos;appli met en cache ses propres fichiers (modèles de détection, images, scripts) pour se charger vite. Aucune photo ni aucun
            résultat n&apos;y est stocké.
          </p>
        </section>

        <section aria-labelledby="stats" className="space-y-2">
          <h2 id="stats" className={heading}>
            Statistiques d&apos;usage
          </h2>
          <p className={text}>
            Nous comptons quelques actions (téléchargement d&apos;une image, d&apos;une planche, installation de l&apos;appli). Seul le nom de
            l&apos;action est envoyé : pas de cookie, pas d&apos;identifiant, pas d&apos;adresse IP enregistrée. Rien n&apos;est envoyé si votre
            navigateur demande de ne pas être suivi (« Do Not Track »).
          </p>
        </section>

        <section aria-labelledby="effacer" className="space-y-2">
          <h2 id="effacer" className={heading}>
            Tout effacer
          </h2>
          <p className={text}>
            Utilisez le bouton de réinitialisation en haut de l&apos;écran pour retirer la photo. Vider les données du site dans votre navigateur
            supprime aussi les favoris.
          </p>
        </section>

        <p className="text-sm text-ink-400">
          Une question ? Voir les contacts sur la page{" "}
          <Link href="/a-propos" className="text-brand-300 underline underline-offset-2">
            À propos
          </Link>
          .
        </p>
      </main>
    </div>
  );
}
