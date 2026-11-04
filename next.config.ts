import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Content-Security-Policy. Next.js injecte des scripts et styles en ligne pour l'hydratation : sans nonce par requête
 * (qui rendrait toutes les pages dynamiques), 'unsafe-inline' reste nécessaire. Le gain reste réel : aucune ressource
 * d'un autre site, pas d'<object>, pas d'intégration dans un cadre, formulaires et base verrouillés.
 * - 'wasm-unsafe-eval' : MediaPipe compile du WebAssembly (n'autorise pas eval() sur du JS).
 * - blob: : aperçus de photos (Object URL) et workers de MediaPipe.
 * - En développement seulement : 'unsafe-eval' (React) et ws: (rechargement à chaud).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self' blob:${isDev ? " ws: wss:" : ""}`,
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

// En-têtes de sécurité appliqués à toutes les routes.
// camera=(self) : seule notre origine peut demander la caméra (Étape 2).
const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Test sur téléphone via l'IP du PC : sans cela, le serveur de dev bloque les requêtes HMR
  // venant du réseau local (ignoré en production).
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Le service worker ne doit jamais être servi depuis un cache HTTP : une mise à jour doit être vue tout de suite.
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default nextConfig;
