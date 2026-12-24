import type { ThemeId } from "./common";

// Every style has lettering of its own. The files are listed in src/fonts.css.

export interface Face {
  family: string;
  weight: number;
  /** Arabic letters are drawn this much larger, so every font reads as big as the others. */
  scale: number;
  /** Extra enlargement of the two big title lines on the menu. */
  title: number;
  /** Extra room between the two title lines, for letters that hang far below or reach far above. */
  lead?: number;
  /** The font leaves so little room between words that they need a second space. */
  tight?: boolean;
  /** Its zero has a dot inside and passes for an 8, so the letter O stands in. */
  dottedZero?: boolean;
  /** The dots of its letters run together below this size, so smaller text is written in plain Cairo, and so are numbers. */
  legible?: number;
  /** Written in square dots, see drawDots in art.ts. */
  dots?: boolean;
  /** Corners of the outline: round for soft letters, square for pixel ones. */
  corners: CanvasLineJoin;
}

/** Used where a style has no say, and while its own font is still loading. */
const FALLBACK = '"Cairo","Segoe UI",Tahoma,"Noto Sans Arabic",system-ui,sans-serif';

export const FACES: Record<ThemeId, Face> = {
  // plain, heavy Kufi: its straight strokes survive being turned into a few dots
  classic: { family: "Noto Kufi Arabic", weight: 900, scale: 1, title: 1, dots: true, corners: "miter" },
  // plump and friendly, like the bird
  bird: { family: "Baloo Bhaijaan 2", weight: 800, scale: 1.1, title: 1.1, corners: "round" },
  // square Kufi, the script of old Jerusalem's inscriptions; its strokes sit well next to cross-stitch
  palestine: { family: "Reem Kufi", weight: 700, scale: 1.2, title: 1.1, tight: true, corners: "round" },
  // Ruqaa handwriting, as on Ramadan cards and banners
  cairo: { family: "Aref Ruqaa", weight: 700, scale: 1.4, title: 1.1, corners: "round" },
  // slender curves with sharp ends, for a fairy tale
  moth: { family: "El Messiri", weight: 700, scale: 1.06, title: 1, corners: "round" },
  // letters made of pixels
  retro: { family: "Handjet", weight: 800, scale: 1.35, title: 1.05, dottedZero: true, corners: "miter" },
  // thick brush strokes, like the title of a manga
  hokage: { family: "Rakkas", weight: 400, scale: 1.4, title: 0.92, lead: 12, corners: "round" },
  // the lettering of old Egyptian film posters and shop signs
  cartoon: { family: "Lalezar", weight: 400, scale: 1.22, title: 1.1, corners: "round" },
  // Arabic letters cut like German blackletter, the script of the old Berlin newspapers
  berlin: { family: "Blaka", weight: 400, scale: 1.5, title: 1.05, lead: 6, legible: 25, corners: "round" },
  // wide, angular letters, like those on football shirts and scoreboards
  madrid: { family: "Changa", weight: 800, scale: 1.12, title: 1.08, corners: "round" },
};

const ARABIC = /[\u0600-\u06ff]/;

/** CSS font for a piece of text. `size` means the same for every face, see `scale`. */
export function fontFor(face: Face, s: string, size: number): string {
  const arabic = ARABIC.test(s);
  if (face.legible && (!arabic || size < face.legible)) return `800 ${size}px ${FALLBACK}`;
  const px = arabic ? size * face.scale : size;
  return `${face.weight} ${px}px "${face.family}",${FALLBACK}`;
}

/** The text as it has to be written in this face. */
export function spell(face: Face, s: string): string {
  if (face.tight) s = s.replace(/ +/g, "$& ");
  if (face.dottedZero) s = s.replace(/0/g, "O");
  return s;
}

/** Settles when all the fonts can be drawn with, or cannot be had. */
export function loadFonts(): Promise<unknown> {
  if (typeof document === "undefined" || !document.fonts) return Promise.resolve();
  const wanted = [`800 24px "Cairo"`, ...Object.values(FACES).map((f) => `${f.weight} 24px "${f.family}"`)];
  return Promise.allSettled(wanted.map((font) => document.fonts.load(font, "الدبانة Abc 123")));
}
