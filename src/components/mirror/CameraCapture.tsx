"use client";

import { Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { canvasToBlob } from "@/lib/image";
import { preloadSegmenter } from "@/lib/segmentation";

/** Côté max de la capture : inutile de garder le 4K d'un capteur de téléphone. */
const CAPTURE_MAX_SIDE = 1280;

function describeCameraError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Accès à la caméra refusé. Autorisez-la dans les réglages du navigateur, ou passez par la galerie.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") return "Aucune caméra détectée sur cet appareil.";
  if (name === "NotReadableError") return "La caméra est déjà utilisée par une autre application.";
  return "Impossible de démarrer la caméra.";
}

interface CameraCaptureProps {
  onCapture: (file: File) => void;
  onClose: () => void;
}

export function CameraCapture({ onCapture, onClose }: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Le modèle (~10 Mo avec le WASM) se télécharge pendant que la personne se cadre.
    preloadSegmenter();

    let cancelled = false;
    let stream: MediaStream | null = null;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch((err) => {
        if (!cancelled) setError(describeCameraError(err));
      });

    // Couper les pistes éteint la LED de la caméra : indispensable à la fermeture.
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || busy) return;
    setBusy(true);
    try {
      // Reproduit le recadrage `object-cover` de l'aperçu : la photo = exactement ce qui est vu à l'écran.
      const { videoWidth: vw, videoHeight: vh } = video;
      const box = video.getBoundingClientRect();
      const boxRatio = box.width / box.height;
      let sw = vw;
      let sh = vh;
      if (vw / vh > boxRatio) sw = vh * boxRatio;
      else sh = vw / boxRatio;
      const scale = Math.min(1, CAPTURE_MAX_SIDE / Math.max(sw, sh));

      const canvas = document.createElement("canvas");
      canvas.width = Math.round(sw * scale);
      canvas.height = Math.round(sh * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      // L'aperçu est en miroir (comme un vrai miroir) : on fige la photo dans le même sens.
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);

      const blob = await canvasToBlob(canvas, "image/jpeg", 0.92);
      onCapture(new File([blob], `selfie-${Date.now()}.jpg`, { type: "image/jpeg" }));
    } catch {
      setError("La capture a échoué. Réessayez.");
      setBusy(false);
    }
  }

  return (
    // Mobile : plein écran avec un cadre portrait 3:4 (le stage inline est trop bas et ne montre qu'une bande du visage).
    // Grand écran : reste dans le stage.
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950 lg:static lg:size-full lg:place-items-stretch">
      <div className="relative aspect-3/4 w-[min(100%,calc(100dvh*3/4))] overflow-hidden bg-ink-950 lg:aspect-auto lg:size-full">
      {error ? (
        <div className="flex size-full flex-col items-center justify-center gap-4 p-6 text-center">
          <p role="alert" className="text-sm text-brand-300">
            {error}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="tap rounded-2xl bg-ink-800 px-5 py-3 text-sm font-medium text-ink-200 hover:bg-ink-700"
          >
            Retour
          </button>
        </div>
      ) : (
        <>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            onPlaying={() => setPlaying(true)}
            className="absolute inset-0 size-full -scale-x-100 object-cover"
          />

          {!playing && (
            <div className="absolute inset-0 grid place-items-center text-ink-400">
              <Loader2 className="size-7 animate-spin" aria-label="Démarrage de la caméra" />
            </div>
          )}

          <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="aspect-3/4 h-3/5 rounded-[50%] border-2 border-dashed border-white/40" />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la caméra"
            className="tap absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-ink-950/60 text-white backdrop-blur"
          >
            <X className="size-5" aria-hidden />
          </button>

          <div className="absolute inset-x-0 bottom-5 flex justify-center">
            <button
              type="button"
              onClick={capture}
              disabled={!playing || busy}
              aria-label="Prendre la photo"
              className="tap grid size-18 place-items-center rounded-full border-4 border-white/90 bg-white/20 backdrop-blur disabled:opacity-40"
            >
              <span className="size-13 rounded-full bg-white" />
            </button>
          </div>
        </>
      )}
      </div>
    </div>
  );
}
