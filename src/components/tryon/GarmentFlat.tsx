import type { ReactNode } from "react";
import type { GarmentShape } from "@/types/tryon";

/** Contours et coutures : toujours sombres et translucides pour rester lisibles sur un vêtement clair comme foncé. */
const LINE = { stroke: "rgba(0,0,0,0.32)", strokeWidth: 1.2, strokeLinejoin: "round", strokeLinecap: "round" } as const;
/** Trait seul : un tracé ouvert ne doit pas être rempli. */
const LN = { ...LINE, fill: "none" } as const;
const SHADE = "rgba(0,0,0,0.18)";
const LIGHT = "rgba(255,255,255,0.28)";

type Draw = (c: string) => ReactNode;

const SHAPES: Record<GarmentShape, Draw> = {
  casquette: (c) => (
    <>
      <path d="M18 62 C18 36 36 24 54 26 C68 28 78 40 78 62Z" fill={c} {...LINE} />
      <path d="M54 26 C50 40 48 52 48 62 M54 26 C62 36 66 50 66 62" {...LN} />
      <circle cx="54" cy="26" r="2.6" fill={c} {...LINE} />
      <path d="M60 60 C78 55 94 61 94 68 C84 71 70 69 60 66Z" fill={c} {...LINE} />
      <path d="M60 60 C78 55 94 61 94 68 C84 71 70 69 60 66Z" fill={SHADE} />
      <path d="M26 40 C30 34 36 31 42 30" stroke={LIGHT} strokeWidth="2" strokeLinecap="round" fill="none" />
    </>
  ),
  bob: (c) => (
    <>
      <path d="M8 64 C8 54 92 54 92 64 C92 76 8 76 8 64Z" fill={c} {...LINE} />
      <path d="M26 64 L30 36 C30 28 70 28 70 36 L74 64 C60 69 40 69 26 64Z" fill={c} {...LINE} />
      <path d="M30 36 C32 43 68 43 70 36" {...LN} />
      <path d="M15 66 C40 73 60 73 85 66" {...LN} strokeDasharray="2 2.4" />
      <path d="M34 50 L33 60" stroke={LIGHT} strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  fedora: (c) => (
    <>
      <path d="M6 62 C6 57 28 56 50 56 C72 56 94 57 94 62 C94 69 72 73 50 73 C28 73 6 69 6 62Z" fill={c} {...LINE} />
      <path d="M30 60 C28 38 34 24 50 26 C66 24 72 38 70 60 C60 63 40 63 30 60Z" fill={c} {...LINE} />
      <path d="M36 29 C44 36 56 36 64 29" {...LN} />
      <path d="M30 51 C42 55 58 55 70 51 L70 60 C60 63 40 63 30 60Z" fill={SHADE} {...LINE} />
    </>
  ),
  tshirt: (c) => (
    <>
      <path d="M35 18 L20 26 L9 44 L24 52 L29 44 L29 85 L71 85 L71 44 L76 52 L91 44 L80 26 L65 18 C61 27 39 27 35 18Z" fill={c} {...LINE} />
      <path d="M35 18 C39 24 61 24 65 18" {...LN} />
      <path d="M29 44 L24 52 M71 44 L76 52" {...LN} />
      <path d="M34 36 L33 70" stroke={LIGHT} strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  chemise: (c) => (
    <>
      <path d="M36 16 L20 24 L7 72 L21 76 L29 48 L29 87 L71 87 L71 48 L79 76 L93 72 L80 24 L64 16 L50 25Z" fill={c} {...LINE} />
      <path d="M36 16 L50 25 L44 34 L32 22Z M64 16 L50 25 L56 34 L68 22Z" fill={LIGHT} {...LINE} />
      <path d="M50 34 L50 87" {...LN} />
      {[42, 55, 68, 80].map((y) => (
        <circle key={y} cx="50" cy={y} r="1.3" fill="rgba(0,0,0,0.4)" />
      ))}
      <path d="M12 64 L22 68" {...LN} />
    </>
  ),
  polo: (c) => (
    <>
      <path d="M35 18 L20 26 L9 44 L24 52 L29 44 L29 85 L71 85 L71 44 L76 52 L91 44 L80 26 L65 18 L50 27Z" fill={c} {...LINE} />
      <path d="M35 18 L50 27 L45 34 L31 23Z M65 18 L50 27 L55 34 L69 23Z" fill={LIGHT} {...LINE} />
      <path d="M50 27 L50 46" {...LN} />
      <circle cx="50" cy="35" r="1.3" fill="rgba(0,0,0,0.4)" />
      <circle cx="50" cy="42" r="1.3" fill="rgba(0,0,0,0.4)" />
      <path d="M29 44 L24 52 M71 44 L76 52" {...LN} />
    </>
  ),
  hoodie: (c) => (
    <>
      <path d="M34 20 L18 28 L7 72 L22 77 L29 50 L29 87 L71 87 L71 50 L78 77 L93 72 L82 28 L66 20Z" fill={c} {...LINE} />
      <path d="M34 20 C32 6 68 6 66 20 C62 31 38 31 34 20Z" fill={c} {...LINE} />
      <path d="M38 20 C40 13 60 13 62 20 C58 27 42 27 38 20Z" fill={SHADE} />
      <path d="M45 28 L44 43 M55 28 L56 43" {...LN} />
      <path d="M36 66 L64 66 L68 85 L32 85Z" {...LN} />
    </>
  ),
  jean: (c) => (
    <>
      <path d="M30 8 L70 8 L75 92 L56 92 L50 38 L44 92 L25 92Z" fill={c} {...LINE} />
      <path d="M30 8 L70 8 L70 16 L30 16Z" fill={SHADE} {...LINE} />
      <path d="M50 16 L50 38" {...LN} />
      <path d="M31 16 C33 27 40 30 46 27 M69 16 C67 27 60 30 54 27" {...LN} strokeDasharray="2 2" />
      <path d="M34 40 L31 88" stroke={LIGHT} strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  pantalon: (c) => (
    <>
      <path d="M31 8 L69 8 L68 92 L55 92 L50 40 L45 92 L32 92Z" fill={c} {...LINE} />
      <path d="M31 8 L69 8 L69 14 L31 14Z" fill={SHADE} {...LINE} />
      <rect x="46.5" y="8" width="7" height="6" fill="none" {...LINE} />
      <path d="M40 16 L38 90 M60 16 L62 90" {...LN} strokeOpacity="0.5" />
      <path d="M50 14 L50 40" {...LN} />
    </>
  ),
  short: (c) => (
    <>
      <path d="M29 14 L71 14 L78 66 L54 66 L50 38 L46 66 L22 66Z" fill={c} {...LINE} />
      <path d="M29 14 L71 14 L71 22 L29 22Z" fill={SHADE} {...LINE} />
      <path d="M50 22 L50 38" {...LN} />
      <path d="M30 22 C32 32 38 35 44 32 M70 22 C68 32 62 35 56 32" {...LN} />
      <path d="M33 38 L30 60" stroke={LIGHT} strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  jupe: (c) => (
    <>
      <path d="M33 14 L67 14 L85 86 C70 92 30 92 15 86Z" fill={c} {...LINE} />
      <path d="M33 14 L67 14 L66 23 L34 23Z" fill={SHADE} {...LINE} />
      <path d="M41 23 L32 89 M50 23 L50 91 M59 23 L68 89" {...LN} strokeOpacity="0.55" />
    </>
  ),
  baskets: (c) => (
    <>
      <path d="M13 72 L13 44 C21 42 29 46 36 53 L40 40 C44 38 48 40 51 45 C57 55 72 57 82 63 C90 67 91 72 89 72Z" fill={c} {...LINE} />
      <path d="M72 58 C82 60 90 64 89 72 L68 72Z" fill={LIGHT} />
      <path d="M41 46 L49 52 M44 41 L53 49" {...LN} />
      <path d="M22 67 C34 65 44 61 53 56" stroke="rgba(255,255,255,0.55)" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M11 72 L91 72 C93 72 93 80 88 80 L15 80 C10 80 9 74 11 72Z" fill="#f1eee8" {...LINE} />
    </>
  ),
  derbies: (c) => (
    <>
      <path d="M13 74 L13 52 C22 53 30 52 38 49 C46 47 52 50 58 54 C70 58 87 60 90 69 L90 74Z" fill={c} {...LINE} />
      <path d="M40 50 L46 57 M45 49 L51 55 M50 49 L56 54" {...LN} />
      <path d="M62 56 C66 60 80 61 88 65" stroke="rgba(255,255,255,0.4)" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M11 74 L92 74 L92 79 L11 79Z" fill="#2b1d14" {...LINE} />
      <path d="M11 79 L27 79 L27 84 L11 84Z" fill="#2b1d14" {...LINE} />
    </>
  ),
  bottines: (c) => (
    <>
      <path d="M15 74 L15 20 L41 20 L41 50 C51 52 61 56 73 60 C87 63 91 69 90 74Z" fill={c} {...LINE} />
      <path d="M15 28 L41 28" {...LN} />
      <path d="M41 50 C47 54 55 57 63 60" {...LN} />
      <path d="M21 34 L21 64" stroke={LIGHT} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M13 74 L92 74 L92 80 L13 80Z" fill="#241a14" {...LINE} />
      <path d="M13 80 L30 80 L30 86 L13 86Z" fill="#241a14" {...LINE} />
    </>
  ),
};

interface GarmentFlatProps {
  shape: GarmentShape;
  /** Couleur de remplissage (hex). */
  color: string;
  className?: string;
}

/** Vêtement « à plat » dessiné en SVG : recolorable à volonté, sans aucune image externe. */
export function GarmentFlat({ shape, color, className }: GarmentFlatProps) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className}>
      {SHAPES[shape](color)}
    </svg>
  );
}
