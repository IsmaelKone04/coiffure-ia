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
| `HF_API_TOKEN` | oui | token Hugging Face, **côté serveur uniquement** (jamais `NEXT_PUBLIC_`) |
| `HF_SPACE_ID` | non | Space d'inpainting (défaut `diffusers/stable-diffusion-xl-inpainting`) |
| `HF_TRYON_SPACE_ID` | non | Space d'essayage vestimentaire |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | non, recommandé en prod | limite de débit partagée entre instances |

Au démarrage, `src/instrumentation.ts` signale dans les logs les variables manquantes.

## Déploiement (Vercel)

1. Importer le dépôt GitHub dans Vercel (framework Next.js détecté, aucune option à changer).
2. Renseigner les variables ci-dessus dans *Project Settings → Environment Variables*.
3. Déployer. Le service worker (`public/sw.js`) et la CSP (`next.config.ts`) ne s'activent qu'en production.

Limites à connaître : le corps d'une requête est plafonné à 4,5 Mo sur Vercel (la photo est compressée côté client en conséquence) ;
la génération dépend du quota gratuit ZeroGPU du Space, d'où la limite de débit et le message « réessayez dans… ».

## Architecture rapide

- `src/lib/segmentation.ts` : masque des cheveux (MediaPipe, client) ; `MaskEditor` pour le retoucher au pinceau.
- `src/app/api/generate` : validation (type réel, taille, catalogue), limite de débit, appel au Space, journal sans donnée perso.
- `src/lib/collage.ts` : collage Avant/Après, planche des essais, filigrane, PDF A4 sans dépendance.
- `src/lib/track.ts` + `/api/event` : compteurs d'usage anonymes (liste fermée, Do Not Track respecté).

## Confidentialité

La photo n'est ni stockée ni journalisée. Détails sur la page `/confidentialite`.
