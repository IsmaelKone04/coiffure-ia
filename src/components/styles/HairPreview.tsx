import { useId } from "react";

/** Calques de cheveux d'une vignette, dans un repère 100x100 : `back` passe derrière le visage, `front` devant. */
interface HairShape {
  back?: string[];
  front?: string[];
  /** Opacité du calque `front` : une coupe très rase se lit comme une ombre sur le crâne. */
  frontOpacity?: number;
  /** Zones dégradées (tempes, nuque) : même couleur que les cheveux, très atténuées. */
  fade?: string[];
  /** Raies et tresses collées, tracées en clair sur le calque `front`. */
  strokes?: string[];
}

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** Mèches verticales (tresses, locs, vanilles) de largeur `w`, de la tempe jusqu'à `bottom`. */
const strands = (xs: number[], w: number, bottom: number) =>
  xs.map((x) => `M${x - w / 2} 38 L${x - w / 2} ${bottom - w / 2} a${w / 2} ${w / 2} 0 0 0 ${w} 0 L${x + w / 2} 38Z`);

/** Calque de cheveux collé au crâne, partagé par les coiffures tressées. */
const SCALP_CAP = "M29 47 C25 24 38 14 50 14 C62 14 75 24 71 47 C66 36 60 31 50 31 C40 31 34 36 29 47Z";

/** Sillons des nattes collées : de la lisière du front vers l'arrière du crâne. */
const CORNROWS = [
  "M50 31 L50 14",
  "M44 32 C42 26 41 20 40 15",
  "M38 34 C35 28 33 22 33 19",
  "M56 32 C58 26 59 20 60 15",
  "M62 34 C65 28 67 22 67 19",
];

const SHAPES: Record<string, HairShape> = {
  "pixie-blonde": {
    front: ["M29 47 C24 24 38 13 54 14 C70 15 77 29 71 47 C69 39 64 33 57 31 C50 37 40 39 29 47Z"],
  },
  "carre-plongeant": {
    back: ["M24 52 C19 22 37 11 52 11 C69 11 82 23 76 52 L79 76 L63 73 L37 73 L21 76Z"],
    front: ["M28 46 C30 28 44 21 58 23 C68 25 73 33 72 46 C62 36 44 33 28 46Z", "M25 44 L33 40 L35 72 L22 76Z"],
  },
  "boucles-naturelles": {
    back: [circle(29, 42, 11), circle(35, 27, 12), circle(52, 20, 13), circle(68, 27, 12), circle(73, 42, 11), circle(27, 56, 8), circle(75, 56, 8)],
    front: [circle(40, 32, 6.5), circle(51, 29, 6.5), circle(62, 32, 6.5)],
  },
  "longs-ondules": {
    back: ["M26 42 C20 14 80 14 74 42 C82 58 72 74 80 90 C70 96 66 90 62 96 L38 96 C34 90 30 96 20 90 C28 74 18 58 26 42Z"],
    front: ["M29 46 C30 28 44 20 58 24 C68 27 72 36 71 47 C62 37 44 33 29 46Z"],
  },
  "degrade-americain": {
    front: ["M30 47 C27 30 38 24 50 24 C62 24 73 30 70 47 C69 36 62 30 50 30 C38 30 31 36 30 47Z"],
    frontOpacity: 0.45,
    back: ["M33 37 C32 20 40 17 50 17 C60 17 68 20 67 37 C60 30 40 30 33 37Z"],
  },
  "buzz-cut": {
    front: ["M30 46 C27 30 38 23 50 23 C62 23 73 30 70 46 C68 36 61 30 50 30 C39 30 32 36 30 46Z"],
    frontOpacity: 0.8,
  },
  pompadour: {
    front: ["M28 46 C20 18 36 4 56 7 C76 10 80 26 72 46 C70 35 64 29 52 28 C41 28 34 35 28 46Z"],
  },
  locks: {
    back: [24, 32, 40, 60, 68, 76].map((x) => `M${x - 3.5} 40 L${x - 3.5} 78 a3.5 3.5 0 0 0 7 0 L${x + 3.5} 40Z`),
    front: ["M28 46 C25 22 38 13 50 13 C62 13 76 22 72 46 C66 33 36 33 28 46Z"],
  },
  "mulet-moderne": {
    // Court sur le dessus et les côtés, long uniquement sur la nuque.
    back: ["M31 48 L22 90 C32 84 38 90 50 86 C62 90 68 84 78 90 L69 48Z"],
    front: [
      "M29 47 C26 26 40 15 53 16 C67 17 75 28 71 47 C66 37 56 32 47 33 C40 35 34 40 29 47Z",
      "M28 48 C26 40 28 36 31 36 L33 52Z",
      "M72 48 C74 40 72 36 69 36 L67 52Z",
    ],
  },
  nappy: {
    back: [circle(50, 34, 24), circle(33, 20, 8), circle(50, 13, 8), circle(67, 20, 8), circle(26, 36, 6), circle(74, 36, 6)],
    front: ["M30 47 C27 28 38 22 50 22 C62 22 73 28 70 47 C68 35 61 30 50 30 C39 30 32 35 30 47Z"],
  },
  taper: {
    front: ["M33 40 C31 25 39 16 50 16 C61 16 69 25 67 40 C65 33 60 29 50 29 C40 29 35 33 33 40Z"],
    fade: ["M29 49 L30 36 C31 34 33 35 34 39 L33 51Z", "M71 49 L70 36 C69 34 67 35 66 39 L67 51Z"],
  },
  "tresses-africaines": {
    back: strands([21, 26, 31, 69, 74, 79], 4, 94),
    front: ["M28 46 C25 22 38 13 50 13 C62 13 76 22 72 46 C66 33 36 33 28 46Z"],
    strokes: ["M50 33 L50 14", "M41 31 L38 15", "M59 31 L62 15"],
  },
  "nattes-collees": { front: [SCALP_CAP], strokes: CORNROWS },
  rouaga: {
    back: strands([23, 28, 72, 77], 3.5, 90),
    front: [SCALP_CAP],
    strokes: CORNROWS,
  },
  "carre-carre": {
    back: strands([22, 27, 32, 68, 73, 78], 3, 92),
    front: [SCALP_CAP],
    strokes: ["M40 16 L40 32", "M50 14 L50 31", "M60 16 L60 32", "M33 24 C42 20 58 20 67 24", "M30 32 C40 27 60 27 70 32"],
  },
  marcoussis: {
    front: [SCALP_CAP],
    strokes: ["M50 31 L50 14", "M48 30 L36 17", "M46 33 L32 24", "M52 30 L64 17", "M54 33 L68 24"],
  },
  vanilles: {
    back: strands([23, 29, 35, 65, 71, 77], 5.5, 74),
    front: ["M28 46 C25 22 38 13 50 13 C62 13 76 22 72 46 C66 33 36 33 28 46Z"],
    strokes: ["M42 32 L39 15", "M50 31 L50 14", "M58 32 L61 15"],
  },
  tissage: {
    back: ["M26 42 C22 14 78 14 74 42 L79 96 L21 96Z"],
    front: ["M29 46 C30 28 42 20 50 22 C58 20 70 28 71 47 C62 37 54 32 50 29 C46 32 38 37 29 46Z"],
  },
};

const FALLBACK = SHAPES["pixie-blonde"];

interface HairPreviewProps {
  styleId: string;
  /** Dégradé [from, to] de la couleur de cheveux. */
  colors: [string, string];
  className?: string;
}

/** Silhouette illustrée d'une coupe : donne une vraie idée du résultat sans image externe. */
export function HairPreview({ styleId, colors, className }: HairPreviewProps) {
  const uid = useId();
  const hair = `${uid}-hair`;
  const bg = `${uid}-bg`;
  const shape = SHAPES[styleId] ?? FALLBACK;

  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className}>
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7d8a93" />
          <stop offset="1" stopColor="#53606a" />
        </linearGradient>
        <linearGradient id={hair} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={colors[0]} />
          <stop offset="1" stopColor={colors[1]} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${bg})`} />
      {/* épaules, cou, oreilles, visage : un mannequin neutre, sans traits, pour ne rien promettre */}
      <path d="M8 100 C10 84 30 77 50 77 C70 77 90 84 92 100Z" fill="#2e3941" />
      <rect x="43" y="60" width="14" height="20" rx="5" fill="#c58f6c" />
      <ellipse cx="30" cy="52" rx="3.5" ry="6" fill="#d39a77" />
      <ellipse cx="70" cy="52" rx="3.5" ry="6" fill="#d39a77" />
      <ellipse cx="50" cy="50" rx="20" ry="25" fill="#e2ab87" />
      {shape.back?.map((d, i) => <path key={`b${i}`} d={d} fill={`url(#${hair})`} />)}
      {/* le visage est repeint par-dessus les cheveux arrière, sans les masquer sur les côtés */}
      <ellipse cx="50" cy="52" rx="19" ry="23" fill="#e2ab87" />
      {shape.fade?.map((d, i) => <path key={`d${i}`} d={d} fill={`url(#${hair})`} opacity={0.4} />)}
      {shape.front?.map((d, i) => <path key={`f${i}`} d={d} fill={`url(#${hair})`} opacity={shape.frontOpacity ?? 1} />)}
      {shape.strokes?.map((d, i) => (
        <path key={`s${i}`} d={d} fill="none" stroke="#fff" strokeOpacity={0.3} strokeWidth={1} strokeLinecap="round" />
      ))}
    </svg>
  );
}
