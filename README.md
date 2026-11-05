# CoiffureIA

Miroir virtuel : l'utilisateur charge un selfie, choisit une coupe et une couleur, et l'IA remplace la chevelure.
La détection des cheveux se fait **dans le navigateur** (MediaPipe) ; seule la génération passe par le serveur.

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind 4 · Vitest.

## Démarrer en local

```bash
npm install
cp .env.example .env.local   # puis renseigner HF_API_TOKEN
npm run dev                  # http://localhost:3000
```

Node 20.9 ou plus. Sur un poste d'entreprise avec proxy TLS, `npm run dev` active déjà `NODE_USE_SYSTEM_CA=1`.
`npm run dev:https` sert l'appli en HTTPS (utile pour tester la caméra depuis un téléphone).

## Scripts

| Commande | Rôle |
| --- | --- |
| `npm run typecheck` | TypeScript sans émission |
| `npm run lint` | ESLint |
| `npm test` | tests Vitest |
| `npm run build` | build de production |
| `npm run icons` | régénère les icônes PWA |

## Variables d'environnement

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `HF_API_TOKEN` | oui (ou Cloudflare ci-dessous) | token Hugging Face, **côté serveur uniquement** (jamais `NEXT_PUBLIC_`) |
| `CLOUDFLARE_ACCOUNT_ID` / `CLOUDFLARE_API_TOKEN` | non, recommandé | moteur de secours gratuit (voir « Quota IA ») |
| `HF_API_TOKEN_2` … `_5` | non | jetons Hugging Face de relais (comptes de personnes réelles de l'équipe) |
| `GENERATION_PROVIDERS` | non | ordre d'essai des moteurs, défaut `hf,cloudflare` |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_SECONDS` | non | plafond par visiteur, défaut 8 requêtes par 600 s ; ex. `4` et `86400` pour 4 essais par jour |
| `HF_STEPS` | non | étapes de calcul demandées à Hugging Face, 8 à 30, défaut 20 (moins = plus d'essais par jour, rendu un peu moins fin) |
| `HF_SPACE_ID` | non | Space d'inpainting (défaut `diffusers/stable-diffusion-xl-inpainting`) |
| `HF_TRYON_SPACE_ID` | non | Space d'essayage vestimentaire |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | non, recommandé en prod | limite de débit partagée entre instances |

Au démarrage, `src/instrumentation.ts` signale dans les logs les variables manquantes.

## Déploiement (Render, offre gratuite)

Le fichier `render.yaml` décrit le service (Node, `npm ci && npm run build`, `npm start`).

1. Sur render.com, *New → Blueprint*, puis choisir le dépôt GitHub (autoriser l'application Render si besoin).
2. Saisir `HF_API_TOKEN` quand Render le demande (et, en option, les variables Upstash).
3. Valider : chaque push sur `main` redéploie automatiquement.

Limites à connaître : l'offre gratuite met le service en veille après ~15 min d'inactivité (premier chargement ~30 s) et dispose de 512 Mo de RAM ;
la génération dépend du quota gratuit ZeroGPU du Space, d'où la limite de débit et le message « réessayez dans… ».
Le service worker et la CSP ne s'activent qu'en production (HTTPS fourni par Render). Les `maxDuration` des routes ne s'appliquent qu'à Vercel.
Le code reste compatible Vercel (en-têtes d'IP gérés), sans en dépendre.

## Quota IA et moteurs de secours

Le quota GPU gratuit de Hugging Face (ZeroGPU) est de **5 minutes par jour et par compte** (40 min en PRO, extensibles à 1 $ les 10 min),
décompté du compte du `HF_API_TOKEN` : tous les visiteurs se le partagent. Les crédits payants ne le prolongent pas (hors PRO).

L'appli essaie donc plusieurs moteurs dans l'ordre (`src/lib/server/fallback.ts`) :

1. **Hugging Face** (SDXL inpainting), le plus fidèle.
2. **Cloudflare Workers AI** (Stable Diffusion 1.5, 512 px), gratuit à hauteur de 10 000 « neurons » par jour (remis à zéro à minuit UTC), sans carte bancaire. Qualité en retrait : c'est un relais, pas un remplaçant.

Quand un moteur répond « quota épuisé », il est mis de côté jusqu'à son renouvellement : les demandes suivantes passent directement au moteur suivant, sans attendre un refus de plus.
Si tous sont épuisés, l'utilisateur voit « réessayez dans … ». Le journal (`generate.ok`) indique le moteur utilisé. Pour tester un moteur seul : `GENERATION_PROVIDERS=cloudflare npm run dev`.

**Aucune dépense n'est nécessaire ni déclenchée par le code** : Render est en offre gratuite, le compte Hugging Face reste gratuit (sans PRO ni crédits, un quota épuisé se traduit par un refus, jamais par une facture) et l'offre gratuite de Cloudflare s'arrête à sa limite quotidienne. Pour tirer le plus du gratuit :

- baisser `HF_STEPS` (par exemple 14) : le quota se compte en secondes de GPU, donc chaque essai coûte moins ;
- resserrer le plafond par visiteur : par défaut 8 requêtes par 10 minutes, ce qui laisse une seule personne vider le quota commun (quelques dizaines d'essais par jour). `RATE_LIMIT_MAX=4` et `RATE_LIMIT_WINDOW_SECONDS=86400` donnent 4 essais par jour et par visiteur ;
- ajouter le moteur Cloudflare (gratuit) comme relais.

Les options payantes, si un jour le budget change : Hugging Face PRO (environ 9 $/mois, 40 min/jour) ou un moteur facturé à l'image (une classe `InpaintProvider` à écrire, voir `cloudflareAi.ts`).

## Architecture rapide

- `src/lib/segmentation.ts` : masque des cheveux (MediaPipe, client) ; `MaskEditor` pour le retoucher au pinceau.
- `src/app/api/generate` : validation (type réel, taille, catalogue), limite de débit, appel au Space, journal sans donnée perso.
- `src/lib/collage.ts` : collage Avant/Après, planche des essais, filigrane, PDF A4 sans dépendance.
- `src/lib/track.ts` + `/api/event` : compteurs d'usage anonymes (liste fermée, Do Not Track respecté).

## Confidentialité

La photo n'est ni stockée ni journalisée. Détails sur la page `/confidentialite`.
