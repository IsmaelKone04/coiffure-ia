"use client";

import {
  AlertTriangle,
  Camera,
  Columns2,
  Download,
  FileText,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Paintbrush,
  Share2,
  Stamp,
} from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore, type ChangeEvent } from "react";
import { useStudio } from "@/context/StudioContext";
import { beforeAfterCollage, comparisonSheet, jpegToPdf, watermarkedImage } from "@/lib/collage";
import { getHairColor } from "@/lib/hairColors";
import { getHairstyle } from "@/lib/hairstyles";
import { track } from "@/lib/track";
import { preloadSegmenter } from "@/lib/segmentation";
import { CameraCapture } from "./CameraCapture";
import { CompareSlider } from "./CompareSlider";
import { HistoryStrip } from "./HistoryStrip";
import { MaskEditor } from "./MaskEditor";

type View = "photo" | "mask" | "result" | "compare";

const subscribeNever = () => () => {};
// Faux au rendu serveur puis vrai côté client si le navigateur expose la caméra
// (absent hors HTTPS) : évite tout écart d'hydratation.
const getLiveCameraSupport = () => typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
const getShareSupport = () => typeof navigator !== "undefined" && typeof navigator.share === "function";

const iconButton =
  "tap grid size-10 place-items-center rounded-full bg-ink-950/60 text-white backdrop-blur hover:bg-ink-950/80";

export function MirrorStage() {
  const { photoUrl, mask, result, history, status, error, setPhotoFromFile, clearPhoto, cancelGeneration } = useStudio();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [watermark, setWatermark] = useState(false);
  const [exporting, setExporting] = useState(false);
  // Lié à l'image affichée (résultat, sinon masque) : une nouvelle photo ou un nouveau résultat revient à l'affichage par défaut.
  const [choice, setChoice] = useState<{ key: string; view: View } | null>(null);
  const liveSupported = useSyncExternalStore(subscribeNever, getLiveCameraSupport, () => false);
  const shareSupported = useSyncExternalStore(subscribeNever, getShareSupport, () => false);

  const key = result?.url ?? mask?.url ?? null;
  const view: View = choice && choice.key === key ? choice.view : result ? "compare" : "photo";
  const comparing = view === "compare" && !!result && !!photoUrl;
  const shown = view === "result" && result ? result.url : view === "mask" && mask ? mask.url : photoUrl;
  const issues = status === "ready" || status === "done" ? (mask?.issues ?? []) : [];
  const resultStyle = getHairstyle(result?.styleId ?? null);

  const tabs: { label: string; value: View }[] = result
    ? [
        { label: "Comparer", value: "compare" },
        { label: "Après", value: "result" },
        { label: "Masque", value: "mask" },
      ]
    : [
        { label: "Photo", value: "photo" },
        { label: "Masque", value: "mask" },
      ];

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) setPhotoFromFile(file);
    // Vide la valeur : sinon re-choisir le même fichier ne déclenche pas `change`.
    e.target.value = "";
  }

  function handleCapture(file: File) {
    setPhotoFromFile(file);
    setCameraOpen(false);
  }

  /** Prépare l'image à exporter (résultat seul ou collage), avec ou sans filigrane. */
  async function exportFile(kind: "result" | "collage"): Promise<File | null> {
    if (!result || !photoUrl) return null;
    setExporting(true);
    try {
      const blob =
        kind === "collage"
          ? await beforeAfterCollage(photoUrl, result.url, watermark)
          : await watermarkedImage(result.url, result.blob, watermark);
      const name = kind === "collage" ? `coiffureia-${result.styleId}-avant-apres.jpg` : `coiffureia-${result.styleId}.jpg`;
      return new File([blob], name, { type: blob.type });
    } catch (err) {
      console.error("Export impossible", err);
      return null;
    } finally {
      setExporting(false);
    }
  }

  async function download(kind: "result" | "collage") {
    const file = await exportFile(kind);
    if (!file) return;
    track(kind === "collage" ? "download_collage" : "download_image");
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  /** Planche de tous les essais de la session, en JPEG ou en fiche PDF (A4). */
  async function downloadSheet(format: "jpg" | "pdf") {
    if (!photoUrl || history.length < 2) return;
    setExporting(true);
    try {
      const items = history.map((item, i) => {
        const color = getHairColor(item.colorId);
        const base = getHairstyle(item.styleId)?.label ?? "Coupe";
        return { url: item.url, label: `${i + 1}. ${base}${color?.prompt ? ` · ${color.label}` : ""}` };
      });
      const sheet = await comparisonSheet(photoUrl, items, watermark);
      let blob = sheet;
      if (format === "pdf") {
        const bitmap = await createImageBitmap(sheet);
        const pdf = jpegToPdf(new Uint8Array(await sheet.arrayBuffer()), bitmap.width, bitmap.height);
        bitmap.close();
        blob = new Blob([pdf.buffer as ArrayBuffer], { type: "application/pdf" });
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `coiffureia-essais.${format}`;
      track(format === "pdf" ? "download_sheet_pdf" : "download_sheet_jpg");
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      console.error("Export impossible", err);
    } finally {
      setExporting(false);
    }
  }

  async function share() {
    const file = await exportFile("result");
    if (!file) return;
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `CoiffureIA — ${resultStyle?.label ?? "ma nouvelle coupe"}` });
      }
    } catch (err) {
      // Fermer la feuille de partage lève AbortError : ce n'est pas une erreur.
      if (!(err instanceof DOMException && err.name === "AbortError")) console.error("Partage impossible", err);
    }
  }

  const cameraButton =
    "tap flex cursor-pointer flex-col items-center gap-2 rounded-2xl bg-brand-500 py-4 font-medium text-ink-950 hover:bg-brand-400";

  return (
    // Hauteur minimale sur mobile : sans elle le stage se réduit à ce que laisse le choix de coiffure.
    <div className="flex min-h-[max(46dvh,16rem)] flex-1 px-4 pb-4 lg:min-h-0">
      <div className="relative flex w-full overflow-hidden rounded-[2rem] bg-ink-900 ring-1 ring-ink-800">
        {photoUrl ? (
          <>
            {comparing ? (
              <CompareSlider
                before={photoUrl}
                after={result.url}
                beforeAlt="Votre selfie, avant"
                afterAlt={`Résultat : ${resultStyle?.label ?? "nouvelle coupe"}`}
              />
            ) : (
              <>
                {/* Object URL local : next/image n'apporte rien ici (pas d'optimisation possible sur un blob:). */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={shown ?? undefined}
                  alt={
                    view === "mask"
                      ? "Masque noir et blanc des cheveux"
                      : view === "result"
                        ? `Résultat : ${resultStyle?.label ?? "nouvelle coupe"}`
                        : "Votre selfie"
                  }
                  // object-contain + absolute : la photo entière reste visible (cheveux compris), quelle que soit la forme du stage.
                  className="absolute inset-0 size-full object-contain"
                  decoding="async"
                />
              </>
            )}

            {/* Annonce vocale : l'écran ne montre la fin d'une génération que visuellement. */}
            <p role="status" className="sr-only">
              {status === "generating"
                ? "Création de votre coupe en cours."
                : result && status === "done"
                  ? `Votre coupe est prête : ${resultStyle?.label ?? "nouvelle coupe"}.`
                  : ""}
            </p>

            {issues.length > 0 && view !== "mask" && (
              <div
                role="note"
                className="absolute top-3 left-3 flex gap-2 rounded-2xl bg-ink-950/80 p-3 text-left text-xs text-brand-300 backdrop-blur"
                // Sous les pastilles du curseur ; ou à gauche des boutons Télécharger/Partager sur l'image seule.
                style={comparing ? { top: "3.25rem", right: "0.75rem" } : { right: result ? "13rem" : "0.75rem" }}
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                <ul className="space-y-1">
                  {issues.map((issue) => (
                    <li key={issue.code}>{issue.message}</li>
                  ))}
                </ul>
              </div>
            )}

            {status === "segmenting" && (
              <div
                role="status"
                className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink-950/60 backdrop-blur-sm"
              >
                <Loader2 className="size-8 animate-spin text-brand-300" aria-hidden />
                <p className="text-sm font-medium text-white">Analyse des cheveux…</p>
              </div>
            )}

            {status === "generating" && (
              <div
                role="status"
                className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink-950/65 px-6 text-center backdrop-blur-sm"
              >
                <Loader2 className="size-8 animate-spin text-brand-300" aria-hidden />
                <p className="text-sm font-medium text-white">Création de votre coupe…</p>
                <p className="text-xs text-ink-300">Cela peut prendre jusqu&apos;à 40 secondes.</p>
                {/* Barre purement indicative (durée moyenne) ; masquée si l'utilisateur réduit les animations. */}
                <div aria-hidden className="h-1.5 w-48 overflow-hidden rounded-full bg-ink-700 motion-reduce:hidden">
                  <div
                    className="h-full rounded-full bg-brand-400"
                    style={{ animation: "progress-fill 40s cubic-bezier(0.1, 0.6, 0.3, 1) forwards" }}
                  />
                </div>
                <button
                  type="button"
                  onClick={cancelGeneration}
                  className="tap mt-1 rounded-full bg-ink-800/90 px-4 py-2 text-sm font-medium text-ink-200 hover:bg-ink-700"
                >
                  Annuler
                </button>
              </div>
            )}

            {status !== "generating" && <HistoryStrip />}

            {(status === "ready" || status === "done") && mask && (
              <div
                role="group"
                aria-label="Affichage"
                className="absolute bottom-3 left-1/2 flex max-w-[calc(100%-1rem)] -translate-x-1/2 gap-0.5 rounded-full bg-ink-950/70 p-1 backdrop-blur sm:gap-1"
              >
                {tabs.map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    aria-pressed={view === tab.value}
                    onClick={() => key && setChoice({ key, view: tab.value })}
                    className="tap rounded-full px-3 py-1.5 text-sm font-medium text-ink-200 aria-pressed:bg-white aria-pressed:text-ink-950 sm:px-4"
                  >
                    {tab.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="tap flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium text-brand-300 hover:text-brand-200 sm:px-3"
                >
                  <Paintbrush className="size-4" aria-hidden />
                  Retoucher
                </button>
              </div>
            )}

            {editing && mask && <MaskEditor onClose={() => setEditing(false)} />}

            {(view === "result" || view === "compare") && result && status !== "generating" && (
              <div className="absolute top-3 right-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setWatermark((w) => !w)}
                  aria-pressed={watermark}
                  aria-label="Ajouter le filigrane CoiffureIA"
                  className={`${iconButton} aria-pressed:bg-white aria-pressed:text-ink-950`}
                >
                  <Stamp className="size-5" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => download("collage")}
                  disabled={exporting}
                  aria-label="Télécharger le collage avant et après"
                  className={iconButton}
                >
                  <Columns2 className="size-5" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => download("result")}
                  disabled={exporting}
                  aria-label="Télécharger l'image"
                  className={iconButton}
                >
                  <Download className="size-5" aria-hidden />
                </button>
                {shareSupported && (
                  <button type="button" onClick={share} disabled={exporting} aria-label="Partager l'image" className={iconButton}>
                    <Share2 className="size-5" aria-hidden />
                  </button>
                )}
              </div>
            )}

            {(view === "result" || view === "compare") && result && status !== "generating" && history.length >= 2 && (
              <div className="absolute top-14 right-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => downloadSheet("jpg")}
                  disabled={exporting}
                  aria-label="Télécharger la planche de tous les essais"
                  className={iconButton}
                >
                  <LayoutGrid className="size-5" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => downloadSheet("pdf")}
                  disabled={exporting}
                  aria-label="Télécharger la fiche PDF des essais"
                  className={iconButton}
                >
                  <FileText className="size-5" aria-hidden />
                </button>
              </div>
            )}

            {status === "error" && error && (
              <div className="absolute inset-x-3 bottom-3 space-y-3 rounded-2xl bg-ink-950/85 p-4 text-center backdrop-blur">
                <p role="alert" className="text-sm text-brand-300">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={clearPhoto}
                  className="tap rounded-xl bg-brand-500 px-4 py-2 text-sm font-medium text-ink-950 hover:bg-brand-400"
                >
                  Reprendre une photo
                </button>
              </div>
            )}
          </>
        ) : cameraOpen ? (
          <CameraCapture onCapture={handleCapture} onClose={() => setCameraOpen(false)} />
        ) : (
          // Écrans courts (< 720 px de haut) : la navigation + le choix de coiffure laissent peu de place, on retire l'ovale.
          <div className="flex w-full flex-col items-center justify-center gap-6 p-6 text-center [@media(max-height:720px)]:gap-4 [@media(max-height:720px)]:p-4">
            <div
              aria-hidden
              className="h-44 w-34 rounded-[50%] border-2 border-dashed border-ink-700 bg-linear-to-b from-ink-800/60 to-transparent [@media(max-height:720px)]:hidden"
            />
            <div className="space-y-1">
              <p className="text-base font-medium text-white">Placez votre visage dans le cadre</p>
              <p className="text-sm text-ink-400">De face, cheveux dégagés, bonne lumière.</p>
            </div>

            <div className="grid w-full max-w-xs grid-cols-2 gap-3">
              {liveSupported ? (
                <button type="button" onClick={() => setCameraOpen(true)} className={cameraButton}>
                  <Camera className="size-6" aria-hidden />
                  Selfie
                </button>
              ) : (
                // Sans accès direct à la caméra (HTTP hors localhost) : repli sur l'appli caméra du système.
                <label className={cameraButton} onClick={preloadSegmenter}>
                  <Camera className="size-6" aria-hidden />
                  Selfie
                  <input type="file" accept="image/*" capture="user" onChange={handleFile} className="sr-only" />
                </label>
              )}
              <label
                onClick={preloadSegmenter}
                className="tap flex cursor-pointer flex-col items-center gap-2 rounded-2xl bg-ink-800 py-4 font-medium text-ink-200 hover:bg-ink-700"
              >
                <ImagePlus className="size-6" aria-hidden />
                Galerie
                <input type="file" accept="image/*" onChange={handleFile} className="sr-only" />
              </label>
            </div>

            {error && (
              <p role="alert" className="text-sm text-brand-300">
                {error}
              </p>
            )}

            {/* Premier contact : le déroulé en trois temps, et ce qu'il advient de la photo. Masqué sous 900 px de haut. */}
            <ol className="flex w-full max-w-xs justify-between gap-2 text-xs text-ink-400 [@media(max-height:900px)]:hidden">
              {["Prenez un selfie", "Choisissez une coupe", "Essayez-la"].map((step, i) => (
                <li key={step} className="flex flex-1 flex-col items-center gap-1">
                  <span aria-hidden className="grid size-6 place-items-center rounded-full bg-ink-800 font-medium text-brand-300">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
            <p className="max-w-xs text-xs text-ink-400">
              La détection se fait sur votre appareil ; la photo n&apos;est envoyée à l&apos;IA que quand vous lancez un essai, et n&apos;est pas
              conservée.{" "}
              <Link href="/confidentialite" className="text-brand-300 underline underline-offset-2">
                En savoir plus
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
