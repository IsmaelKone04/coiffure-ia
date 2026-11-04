import type { MetadataRoute } from "next";

// Icônes PNG générées par scripts/generate-icons.mjs (Android exige du PNG 192/512 pour proposer l'installation).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CoiffureIA",
    short_name: "CoiffureIA",
    description: "Simulation de coiffure ultra-réaliste à partir d'un selfie.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0c0a09",
    theme_color: "#0c0a09",
    lang: "fr",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
