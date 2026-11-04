
📑 CAHIER DES CHARGES : CoiffureIA (PWA Mobile-First)


1. Objectif du Projet

Créer une application web mobile-first (Progressive Web App) permettant de simuler des coupes de cheveux de manière ultra-réaliste à partir d'un selfie, en utilisant un détourage local et l'Inpainting de l'API gratuite Hugging Face.

2. Spécifications Techniques & Architecture

• Frontend & Backend : Next.js 14+ (App Router) hébergé sur Vercel (Forfait Gratuit).
• Styles & UI : Tailwind CSS + Lucide React (Icônes).
• Traitement d'Image Local (Détourage) : @tensorflow-models/body-segmentation ou MediaPipe Selfie Segmentation (exécuté côté client sur le smartphone pour économiser les ressources serveur).
• Génération IA : API Serverless gratuite de Hugging Face (Modèle : stabilityai/stable-diffusion-2-inpainting ou équivalent récent et performant).
• Gestion des États : Hooks React natifs (useState, useContext).
• Sécurité : Variables d'environnement strictes (.env.local) pour masquer la clé API Hugging Face côté serveur (Vercel Serverless Functions).

3. Fonctionnalités Clés (MVP)

• Interface Mobile-First PWA : Design imitant une app native (Header fixe, zone miroir centrale, carrousel horizontal en bas pour le choix des coupes, gros bouton d'action).
• Capture/Import : Accès à la caméra frontale du smartphone ou import depuis la galerie.
• Segmentation Magique : Algorithme JS qui détecte automatiquement les cheveux de l'utilisateur pour créer le masque d'Inpainting noir et blanc en < 2 secondes.
• Galerie de Styles : Catalogue prédéfini de prompts de coiffures (ex: "Coupe Pixie blonde", "Dégradé américain homme", "Carré plongeant brun").
• Téléchargement & Partage : Bouton pour sauvegarder l'image finale sur le téléphone.
