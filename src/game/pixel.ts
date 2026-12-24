import { W, type View } from "./common";

// Helpers for the pixel-art styles. Everything is measured in cells; a cell is P×P game units.

type Ctx = CanvasRenderingContext2D;

/** Ordered-dither thresholds: they turn two flat colours into a smooth 8-bit blend. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
export const dither = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

export function pixels(P: number, ink: string) {
  const cell = (c: Ctx, x: number, y: number, w: number, h: number, col: string) => {
    c.fillStyle = col;
    c.fillRect(x * P, y * P, w * P, h * P);
  };
  /** Filled ellipse made of cells. */
  const blob = (c: Ctx, ox: number, oy: number, rx: number, ry: number, col: string) => {
    for (let j = Math.floor(oy - ry); j <= Math.ceil(oy + ry); j++) {
      for (let i = Math.floor(ox - rx); i <= Math.ceil(ox + rx); i++) {
        const dx = (i + 0.5 - ox) / rx;
        const dy = (j + 0.5 - oy) / ry;
        if (dx * dx + dy * dy <= 1) cell(c, i, j, 1, 1, col);
      }
    }
  };
  const inked = (c: Ctx, ox: number, oy: number, rx: number, ry: number, col: string) => {
    blob(c, ox, oy, rx + 1, ry + 1, ink);
    blob(c, ox, oy, rx, ry, col);
  };
  return { cell, blob, inked };
}

const DIGITS = [
  [".####.", "##..##", "##..##", "##..##", "##..##", "##..##", "##..##", ".####."],
  [".##", "###", ".##", ".##", ".##", ".##", ".##", ".##"],
  ["#####.", "....##", "....##", ".####.", "##....", "##....", "##....", "######"],
  ["#####.", "....##", "....##", ".####.", "....##", "....##", "....##", "#####."],
  ["##..##", "##..##", "##..##", "######", "....##", "....##", "....##", "....##"],
  ["######", "##....", "##....", "#####.", "....##", "....##", "....##", "#####."],
  [".####.", "##....", "##....", "#####.", "##..##", "##..##", "##..##", ".####."],
  ["######", "....##", "....##", "...##.", "..##..", "..##..", "..##..", "..##.."],
  [".####.", "##..##", "##..##", ".####.", "##..##", "##..##", "##..##", ".####."],
  [".####.", "##..##", "##..##", ".#####", "....##", "....##", "....##", ".####."],
];

interface ScoreLook {
  P: number;
  ink: string;
  /** Size of one digit dot, in cells. */
  dot: number;
  /** Thickness of the outline, in cells. */
  edge: number;
  color: (row: number) => string;
  /** Colour of the raised side below the digits. */
  side?: string;
}

/** Big score in blocky digits; they grow for a moment on each point. */
export function pixelScore(v: View, score: number, pop: number, { P, ink, dot, edge, color, side }: ScoreLook) {
  const s = String(score);
  const k = pop > 0.4 ? dot + 1 : dot;
  const glyphs = [...s].map((d) => DIGITS[+d]);
  const w = glyphs.reduce((sum, g) => sum + (g[0].length + 1) * k, -k) + edge * 2;
  const h = 8 * k + edge * 2 + (side ? 2 : 0);
  const { cell } = pixels(P, ink);
  v.art.stamp(
    v.c,
    `score|${s}|${k}`,
    W / 2 - (w * P) / 2,
    66,
    w * P,
    h * P,
    (c) => {
      const draw = (grow: number, dy: number, col: (row: number) => string) => {
        let x = edge;
        for (const g of glyphs) {
          g.forEach((line, row) => {
            for (let i = 0; i < line.length; i++) {
              if (line[i] !== "#") continue;
              // the outline is cut at the corners, so the digits look rounded
              cell(c, x + i * k - grow, edge + row * k + dy - grow + 1, k + grow * 2, k + grow * 2 - 2, col(row));
              cell(c, x + i * k - grow + 1, edge + row * k + dy - grow, k + grow * 2 - 2, k + grow * 2, col(row));
              if (!grow) cell(c, x + i * k, edge + row * k + dy, k, k, col(row));
            }
          });
          x += (g[0].length + 1) * k;
        }
      };
      draw(edge, 0, () => ink);
      if (side) {
        draw(edge, 2, () => ink);
        draw(0, 2, () => side);
      }
      draw(0, 0, color);
    },
    P,
  );
}
