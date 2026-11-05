"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { generateHairstyle } from "@/lib/generate";
import { isImageFile, loadWorkCanvas } from "@/lib/image";
import { loadPhoto, removePhoto, savePhoto } from "@/lib/photoStore";
import { DEFAULT_COLOR_ID } from "@/lib/hairColors";
import { getHairstyle } from "@/lib/hairstyles";
import { newId } from "@/lib/id";
import { buildStyleMask, editedMask, preloadSegmenterWhenIdle, segmentHair, type HairMask } from "@/lib/segmentation";
import type { StudioStatus } from "@/types/studio";

const MAX_FILE_BYTES = 20 * 1024 * 1024;
/** Résultats gardés en mémoire pour la session (chaque image pèse quelques centaines de Ko). */
export const MAX_HISTORY = 8;

/** Masque + URL d'aperçu (Object URL du PNG noir & blanc). */
export type HairMaskView = HairMask & { url: string };

/** Résultat de segmentation, rattaché au fichier analysé pour ignorer tout résultat périmé. */
interface Segmentation {
  file: File;
  mask?: HairMaskView;
  error?: string;
}

/** Image générée par l'IA + Object URL d'affichage. */
export interface ResultView {
  id: string;
  blob: Blob;
  url: string;
  styleId: string;
  colorId: string;
}

/** Masque élargi pour la coiffure choisie (aperçu de l'onglet « Masque »), rattaché au masque et à la coiffure dont il est issu. */
interface StyledMask {
  source: HairMaskView;
  styleId: string;
  url: string;
}

/** Masque retouché à la main, rattaché au masque automatique dont il est parti. */
interface MaskEdit {
  source: HairMaskView;
  mask: HairMaskView;
}

/** État d'une génération, rattaché à la photo : un résultat ne s'applique jamais à une autre photo. */
interface Generation {
  file: File;
  phase: "running" | "done" | "error";
  /** Historique de la session, du plus ancien au plus récent : conservé pendant un nouvel essai ou après son échec. */
  items: ResultView[];
  /** Résultat affiché ; null tant qu'aucun n'a abouti. */
  activeId: string | null;
  error?: string;
}

interface StudioValue {
  photoUrl: string | null;
  photoFile: File | null;
  mask: HairMaskView | null;
  /** Cheveux tels que détectés automatiquement (avant retouche), pour pouvoir tout annuler. */
  autoHair: Uint8Array | null;
  /** Vrai si le masque a été retouché au pinceau. */
  maskEdited: boolean;
  result: ResultView | null;
  /** Résultats de la session (miniatures), du plus ancien au plus récent. */
  history: ResultView[];
  selectedStyleId: string | null;
  colorId: string;
  status: StudioStatus;
  /** Erreur de téléversement ou d'analyse : la photo est à reprendre. */
  error: string | null;
  /** Erreur de génération : on peut simplement réessayer. */
  generationError: string | null;
  setPhotoFromFile: (file: File) => void;
  clearPhoto: () => void;
  selectStyle: (id: string) => void;
  selectColor: (id: string) => void;
  /** Affiche un résultat de l'historique. */
  selectResult: (id: string) => void;
  /** Remplace les cheveux du masque par une version retouchée ; rejette si le masque est vide. */
  applyMaskEdit: (hair: Uint8Array) => Promise<void>;
  /** Revient au masque automatique. */
  resetMaskEdit: () => void;
  generate: () => void;
  cancelGeneration: () => void;
}

const StudioContext = createContext<StudioValue | null>(null);

export function StudioProvider({ children }: { children: ReactNode }) {
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [selectedStyleId, setSelectedStyleId] = useState<string | null>(null);
  const [colorId, setColorId] = useState<string>(DEFAULT_COLOR_ID);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [segmentation, setSegmentation] = useState<Segmentation | null>(null);
  const [generation, setGeneration] = useState<Generation | null>(null);
  const [styled, setStyled] = useState<StyledMask | null>(null);
  const [edit, setEdit] = useState<MaskEdit | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Chaque Object URL garde le Blob en mémoire tant qu'il n'est pas révoqué :
  // on suit l'URL courante pour la libérer à chaque remplacement et au démontage.
  const urlRef = useRef<string | null>(null);
  const replaceUrl = useCallback((next: string | null) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = next;
    setPhotoUrl(next);
  }, []);
  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  // Les modèles de segmentation se chargent dès que la page est au repos : la première photo est alors analysée sans attente.
  useEffect(() => preloadSegmenterWhenIdle(), []);

  // Restaure la photo si la page a été rechargée pendant que l'appli caméra était ouverte.
  useEffect(() => {
    let cancelled = false;
    loadPhoto().then((file) => {
      if (cancelled || !file || urlRef.current) return;
      setPhotoFile(file);
      replaceUrl(URL.createObjectURL(file));
    });
    return () => {
      cancelled = true;
    };
  }, [replaceUrl]);

  // Segmentation locale des cheveux à chaque nouvelle photo. Le nettoyage annule le résultat
  // d'une photo remplacée entre-temps (la segmentation, elle, ne peut pas être interrompue).
  useEffect(() => {
    if (!photoFile) return;
    let cancelled = false;
    (async () => {
      try {
        const canvas = await loadWorkCanvas(photoFile);
        const mask = await segmentHair(canvas);
        if (cancelled) return;
        setSegmentation({ file: photoFile, mask: { ...mask, url: URL.createObjectURL(mask.blob) } });
      } catch (err) {
        if (cancelled) return;
        setSegmentation({
          file: photoFile,
          error: err instanceof Error ? err.message : "L'analyse de la photo a échoué.",
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [photoFile]);

  // Libère l'Object URL du masque dès qu'il est remplacé (ou au démontage).
  useEffect(() => {
    const url = segmentation?.mask?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [segmentation]);

  // Masque élargi pour la coiffure choisie : c'est celui que l'onglet « Masque » montre et que la génération enverra.
  const autoMask = segmentation && segmentation.file === photoFile ? (segmentation.mask ?? null) : null;
  const baseMask = edit && edit.source === autoMask ? edit.mask : autoMask;
  useEffect(() => {
    const reach = getHairstyle(selectedStyleId)?.reach;
    if (!baseMask || !selectedStyleId || !reach) return;
    let cancelled = false;
    const styleId = selectedStyleId;
    buildStyleMask(baseMask, reach)
      .then((blob) => {
        if (!cancelled) setStyled({ source: baseMask, styleId, url: URL.createObjectURL(blob) });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [baseMask, selectedStyleId]);

  // Libère l'Object URL du masque retouché dès qu'il est remplacé (ou au démontage).
  const editUrl = edit?.mask.url;
  useEffect(
    () => () => {
      if (editUrl) URL.revokeObjectURL(editUrl);
    },
    [editUrl],
  );

  // Libère l'Object URL du masque élargi dès qu'il est remplacé (ou au démontage).
  const styledUrl = styled?.url;
  useEffect(
    () => () => {
      if (styledUrl) URL.revokeObjectURL(styledUrl);
    },
    [styledUrl],
  );

  // Libère les Object URL des résultats sortis de l'historique (remplacement, plafond, nouvelle photo) et tous au démontage.
  const items = generation?.items;
  const liveUrls = useRef(new Set<string>());
  useEffect(() => {
    const next = new Set((items ?? []).map((item) => item.url));
    for (const url of liveUrls.current) if (!next.has(url)) URL.revokeObjectURL(url);
    liveUrls.current = next;
  }, [items]);
  useEffect(() => {
    const live = liveUrls.current;
    return () => {
      for (const url of live) URL.revokeObjectURL(url);
      live.clear();
    };
  }, []);

  // Une requête en cours n'a plus de destinataire quand l'écran est quitté.
  useEffect(() => () => abortRef.current?.abort(), []);

  const resetGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setGeneration(null);
  }, []);

  const setPhotoFromFile = useCallback(
    (file: File) => {
      if (!isImageFile(file)) {
        setUploadError("Ce fichier n'est pas une image.");
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setUploadError("Image trop lourde (20 Mo max).");
        return;
      }
      setUploadError(null);
      resetGeneration();
      setEdit(null);
      setPhotoFile(file);
      replaceUrl(URL.createObjectURL(file));
      void savePhoto(file);
    },
    [replaceUrl, resetGeneration],
  );

  const clearPhoto = useCallback(() => {
    resetGeneration();
    setPhotoFile(null);
    setUploadError(null);
    setSegmentation(null);
    setEdit(null);
    replaceUrl(null);
    void removePhoto();
  }, [replaceUrl, resetGeneration]);

  const current = segmentation && segmentation.file === photoFile ? segmentation : null;
  const baseMaskView = baseMask;
  const useStyled = !!styled && styled.source === baseMaskView && styled.styleId === selectedStyleId;
  const styledUrlNow = useStyled ? styled.url : null;
  const mask = useMemo(
    () => (baseMaskView && styledUrlNow ? { ...baseMaskView, url: styledUrlNow } : baseMaskView),
    [baseMaskView, styledUrlNow],
  );
  const currentGeneration = generation && generation.file === photoFile ? generation : null;
  const history = useMemo(() => currentGeneration?.items ?? [], [currentGeneration]);
  const result = history.find((item) => item.id === currentGeneration?.activeId) ?? null;

  const generate = useCallback(() => {
    if (!photoFile || !baseMaskView || !selectedStyleId) return;
    const file = photoFile;
    const styleId = selectedStyleId;
    const color = colorId;
    const base = baseMaskView;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setGeneration((prev) => ({
      file,
      phase: "running",
      items: prev?.file === file ? prev.items : [],
      activeId: prev?.file === file ? prev.activeId : null,
    }));
    // Le masque est recalculé ici (quelques ms) : on n'envoie jamais un masque d'une autre coiffure.
    buildStyleMask(base, getHairstyle(styleId)?.reach)
      .then((maskBlob) => generateHairstyle({ photo: file, mask: maskBlob, styleId, colorId: color, signal: controller.signal }))
      .then((blob) => {
        if (controller.signal.aborted) return;
        const item: ResultView = { id: newId(), blob, url: URL.createObjectURL(blob), styleId, colorId: color };
        setGeneration((prev) => ({
          file,
          phase: "done",
          items: [...(prev?.file === file ? prev.items : []), item].slice(-MAX_HISTORY),
          activeId: item.id,
        }));
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : "La génération a échoué. Réessayez.";
        setGeneration((prev) => ({
          file,
          phase: "error",
          error: message,
          items: prev?.file === file ? prev.items : [],
          activeId: prev?.file === file ? prev.activeId : null,
        }));
      });
  }, [photoFile, baseMaskView, selectedStyleId, colorId]);

  const selectResult = useCallback((id: string) => {
    setGeneration((prev) => (prev && prev.items.some((item) => item.id === id) ? { ...prev, activeId: id } : prev));
  }, []);

  const applyMaskEdit = useCallback(
    async (hair: Uint8Array) => {
      if (!autoMask) return;
      const edited = await editedMask(autoMask, hair);
      setEdit({ source: autoMask, mask: { ...edited, url: URL.createObjectURL(edited.blob) } });
    },
    [autoMask],
  );
  const resetMaskEdit = useCallback(() => setEdit(null), []);

  const cancelGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    // Annuler ne perd pas un résultat déjà obtenu.
    setGeneration((prev) => (prev?.items.length ? { ...prev, phase: "done", error: undefined } : null));
  }, []);

  const status: StudioStatus = !photoFile
    ? "idle"
    : !current
      ? "segmenting"
      : current.error
        ? "error"
        : currentGeneration?.phase === "running"
          ? "generating"
          : result
            ? "done"
            : "ready";
  const error = uploadError ?? current?.error ?? null;
  const generationError = currentGeneration?.phase === "error" ? (currentGeneration.error ?? null) : null;

  const value = useMemo<StudioValue>(
    () => ({
      photoUrl,
      photoFile,
      mask,
      autoHair: autoMask?.hair ?? null,
      maskEdited: !!edit && edit.source === autoMask,
      result,
      history,
      selectedStyleId,
      colorId,
      status,
      error,
      generationError,
      setPhotoFromFile,
      clearPhoto,
      selectStyle: setSelectedStyleId,
      selectColor: setColorId,
      selectResult,
      applyMaskEdit,
      resetMaskEdit,
      generate,
      cancelGeneration,
    }),
    [
      photoUrl,
      photoFile,
      mask,
      autoMask,
      edit,
      result,
      history,
      selectedStyleId,
      colorId,
      status,
      error,
      generationError,
      setPhotoFromFile,
      clearPhoto,
      selectResult,
      applyMaskEdit,
      resetMaskEdit,
      generate,
      cancelGeneration,
    ],
  );

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio(): StudioValue {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error("useStudio doit être utilisé dans <StudioProvider>.");
  return ctx;
}
