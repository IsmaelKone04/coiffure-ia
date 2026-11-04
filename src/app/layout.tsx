import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { InstallPrompt } from "@/components/layout/InstallPrompt";
import { ServiceWorkerRegister } from "@/components/layout/ServiceWorkerRegister";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans", display: "swap" });

export const metadata: Metadata = {
  title: { default: "CoiffureIA", template: "%s · CoiffureIA" },
  description: "Essayez une nouvelle coupe de cheveux sur votre selfie, ou une tenue complète sur votre photo.",
  applicationName: "CoiffureIA",
  appleWebApp: { capable: true, title: "CoiffureIA", statusBarStyle: "black-translucent" },
  icons: { icon: "/icon.svg", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0c0a09",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning : Chrome iOS injecte un attribut (__gcrremoteframetoken) sur <html> avant l'hydratation.
    <html lang="fr" className={geist.variable} suppressHydrationWarning>
      <body className="font-sans antialiased">
        {children}
        <ServiceWorkerRegister />
        <InstallPrompt />
      </body>
    </html>
  );
}
