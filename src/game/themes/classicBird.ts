import { sprite } from "../pixel";

// The bird of the classic style, which is also on its medals. The icon of the app shows the same bird from nearer.

type Ctx = CanvasRenderingContext2D;

/** Game units per dot: the whole screen is 144×256 dots. */
export const P = 2.5;
/** Outline of everything. */
export const INK = "#543847";

/** Without its wing. K outline, L lit, Y body, D shaded, W white of the eye, G its shade, P pupil, B and b beak. */
export const BIRD = [
  "......KKKKKK.....",
  "....KKLLLKWWK....",
  "...KLLLYKWWWWK...",
  "..KLYYYYKWWWPWK..",
  "..KYYYYYKGWWPWK..",
  ".KYYYYYYYKGWWWK..",
  ".KYYYYYYYYKKKKKK.",
  ".KYYYYYYYKBBBBBBK",
  ".KDYYYYYKBKKKKKK.",
  "..KDDYYYYKbbbbbK.",
  "...KKDDDDDKKKKK..",
  ".....KKKKK.......",
];
/** Raised, level and lowered, with the row each one starts on. */
const WINGS: [number, string[]][] = [
  [2, [".KKKK..", "KWWWWK.", "KWWWWWK", ".KGWWGK", "..KKKK."]],
  [5, [".KKKKK.", "KWWWWWK", "KGWWWGK", ".KKKKK."]],
  [6, ["..KKKK.", ".KWWWWK", "KWWWWWK", "KGWWGK.", ".KKKK.."]],
];
export const PLUMAGE = [
  { L: "#fbd65c", Y: "#f8b733", D: "#e0862a", B: "#fc4a1a", b: "#e03a12" }, // yellow
  { L: "#7fdcf6", Y: "#33b1e4", D: "#1f82c0", B: "#fc6a48", b: "#e65334" }, // blue
  { L: "#fc8a3c", Y: "#f83c20", D: "#cc2c16", B: "#fbb444", b: "#ec9a2c" }, // red
].map((p) => ({ ...p, K: INK, W: "#fafafa", G: "#d5e4cb", P: INK }));
export const BIRD_W = 17;
export const BIRD_H = 12;

export function paintBird(c: Ctx, color: number, wing: number) {
  sprite(c, P, BIRD, PLUMAGE[color]);
  const [y, rows] = WINGS[wing];
  sprite(c, P, rows, PLUMAGE[color], 0, y);
}
